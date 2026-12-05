"""
Stateful accessor for the SADG traffic dataset, trained ML artifacts, and cached aggregates.

Heavy objects (dataset frame, fitted pipeline, adjacency graph) are built lazily once and cached
module-level so API responses stay small and fast. Aggregates are computed per call on cached frames.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from ml.preprocessing import (
    FEATURES,
    LAG_COLS,
    LEVEL_LABELS,
    MODEL_DIR,
    TARGET,
    dataset_path,
    level_for_volume,
    load_dataset,
    sha256_file,
)

try:
    import joblib
except Exception:  # pragma: no cover - joblib ships with sklearn
    joblib = None

LAG_COLS = [f"feature_{i}" for i in range(10)]  # feature_0..feature_9; feature_9 is most recent

CACHE: dict[str, Any] = {"loaded": False}

ADJACENCY_PATH = Path(__file__).resolve().parents[3] / "traffic_dataset_adjacency_readable.csv"
LEVELS = ["low", "moderate", "high", "severe"]


def _describe_series(series: pd.Series) -> dict:
    numeric = pd.to_numeric(series, errors="coerce")
    out = {
        "dtype": str(series.dtype),
        "n_unique": int(series.nunique()),
        "example": None,
        "min": None,
        "max": None,
    }
    if len(series):
        out["example"] = round(float(series.iloc[0]), 6) if series.dtype.kind == "f" else (
            int(series.iloc[0]) if series.dtype.kind == "i" else str(series.iloc[0])
        )
    if numeric.notna().any():
        out["min"] = round(float(numeric.min()), 6)
        out["max"] = round(float(numeric.max()), 6)
    return out


def _feature_dictionary(df: pd.DataFrame) -> list[dict]:
    """Feature reference built from the actual frame: dtype, real values, taxonomy, role."""
    entries: list[dict] = []

    stats = _describe_series(df["split"])
    entries.append({
        "name": "split",
        "meaning": "Observation window marker. Train and test are disjoint contiguous time blocks; model metrics come from test only.",
        "unit": None,
        "role": ["metadata", "visualization"],
        "source_column": True,
        **stats,
    })
    stats = _describe_series(df["location_id"])
    entries.append({
        "name": "location_id",
        "meaning": "Sensor location index (row identifier of the adjacency matrix). 36 locations, Northern Virginia / Washington D.C. region per source docs.",
        "unit": "sensor index 0–35",
        "role": ["metadata", "visualization"],
        "source_column": True,
        **stats,
    })
    stats = _describe_series(df["sample_index"])
    entries.append({
        "name": "sample_index",
        "meaning": "Quarter-hour sequence position inside the 15-minute observation grid. Not a calendar timestamp; positions restart per location.",
        "unit": "quarter-hour slot",
        "role": ["metadata", "visualization"],
        "source_column": True,
        **stats,
    })
    stats = _describe_series(df["hour_of_day"])
    entries.append({
        "name": "hour_of_day (derived)",
        "meaning": "Derived: value of the verified hour-of-day one-hot block (feature_15–38). Not physically stored in the CSV.",
        "unit": "hour 0–23",
        "role": ["visualization"],
        "source_column": False,
        **stats,
    })

    lag_meanings = {
        9: "most recent reading (15 min before the predicted quarter-hour)",
    }
    for i in range(48):
        col = f"feature_{i}"
        stats = _describe_series(df[col])
        if i <= 9:
            steps_back = 10 - i
            meaning = (
                f"Volume reading {steps_back * 15} minutes before the predicted quarter-hour"
                + (f" — {lag_meanings[i]}." if i in lag_meanings else "")
            )
            unit = "traffic index (0–1)"
            role = ["training", "inference"]
        elif i <= 14:
            meaning = "Day/context indicator. Source docs list a weekday one-hot among the 47 features, but exact column boundaries are not annotated in this export."
            unit = None
            role = ["training", "inference", "semantics not annotated"]
        elif i <= 38:
            hour = i - 15
            meaning = f"Hour-of-day one-hot switch: 1 when the window falls in hour {hour}:00–{hour}:15 (verified single-active block feature_15–38)."
            unit = "one-hot (usually 0 or 1)"
            role = ["training", "inference", "hour decoding"]
        elif i == 39:
            meaning = "Lane count code for the sensor's road segment (values 1–5 per source docs)."
            unit = "lane code 1–5"
            role = ["training", "inference"]
        else:
            meaning = "Per-location constant (road / direction attribute code). Identical for every window of one sensor."
            unit = "attribute code"
            role = ["training", "inference", "location identity"]
        entries.append({"name": col, "meaning": meaning, "unit": unit, "role": role, "source_column": True, **stats})

    stats = _describe_series(df[TARGET])
    entries.append({
        "name": TARGET,
        "meaning": "Prediction TARGET: normalized traffic index 15 minutes ahead for that sensor window (0–1 scale from the source export).",
        "unit": "traffic index (0–1)",
        "role": ["target", "visualization"],
        "source_column": True,
        **stats,
    })
    return entries


def _period_info(df: pd.DataFrame) -> dict:
    """Verifiable time coverage per partition, derived from sequence positions (no calendar dates exist in the export)."""
    out: dict[str, Any] = {
        "calendar_dates_available": False,
        "note": "The export contains no calendar timestamps. Coverage is expressed in quarter-hour slots (15-minute cadence).",
    }
    for split_name in ("train", "test", "all"):
        part = df if split_name == "all" else df[df["split"] == split_name]
        if part.empty:
            continue
        per_loc = part.groupby("location_id")["sample_index"].agg(["min", "max"])
        span = int((per_loc["max"] - per_loc["min"]).min()) + 1
        out[split_name] = {
            "rows": int(len(part)),
            "locations": int(part["location_id"].nunique()),
            "first_quarter_hour": int(per_loc["min"].min()),
            "last_quarter_hour": int(per_loc["max"].max()),
            "slots_per_location": span,
            "hours_per_location": round(span * 15 / 60, 2),
            "days_per_location": round(span * 15 / 1440, 2),
        }
    return out


def _hour_of_day_series(df: pd.DataFrame) -> pd.Series:
    """Verified hour-of-day one-hot block: feature_15..feature_38."""
    block = df[[f"feature_{i}" for i in range(15, 39)]].to_numpy()
    hour = np.argmax(block, axis=1)
    has_any = block.max(axis=1) > 0.5
    return pd.Series(np.where(has_any, hour, -1), index=df.index)


def _load_model():
    model_path = MODEL_DIR / "traffic_congestion_model.pkl"
    metadata_path = MODEL_DIR / "metadata.json"
    if not (model_path.exists() and metadata_path.exists() and joblib is not None):
        return None, None
    pipeline = joblib.load(model_path)
    metadata = json.loads(metadata_path.read_text())
    return pipeline, metadata


def _adjacency_edges(path: Path) -> list[list[int]]:
    if not path.exists():
        return []
    frame = pd.read_csv(path)
    cols = [c for c in frame.columns if c.startswith("location_") and c != "location_id"]
    edges: list[list[int]] = []
    for _, row in frame.iterrows():
        i = int(row["location_id"])
        for col in cols:
            if int(row[col]) == 1:
                j = int(col.split("_")[1])
                if i != j and [j, i] not in edges:
                    edges.append([i, j])
    return edges


def ensure_loaded() -> None:
    if CACHE["loaded"]:
        return
    df = load_dataset(dataset_path())
    df["hour_of_day"] = _hour_of_day_series(df)

    pipeline, metadata = _load_model()
    cuts = tuple(metadata["cuts"]) if metadata else (0.25, 0.60, 0.85)
    df["congestion_level"] = [level_for_volume(float(v), cuts) for v in df[TARGET]]

    CACHE.update(df=df, pipeline=pipeline, metadata=metadata, cuts=cuts, loaded=True)
    CACHE["edges"] = _adjacency_edges(ADJACENCY_PATH)
    CACHE["feature_dictionary"] = _feature_dictionary(df)
    CACHE["period"] = _period_info(df)


def row_to_dict(row: pd.Series, include_lags: bool = True) -> dict:
    data = {
        "split": row["split"],
        "location_id": int(row["location_id"]),
        "sample_index": int(row["sample_index"]),
        "hour_of_day": int(row["hour_of_day"]) if row["hour_of_day"] >= 0 else None,
        "volume": round(float(row[TARGET]), 6),
        "congestion_level": row["congestion_level"],
        "congestion_label": LEVEL_LABELS[row["congestion_level"]],
    }
    if include_lags:
        data["lag_1"] = round(float(row[LAG_COLS[-1]]), 6)
        data["lags_mean"] = round(float(row[list(LAG_COLS)].mean()), 6)
    return data


def threshold_table() -> dict:
    cuts = CACHE["cuts"]
    return {
        "low": 0.0,
        "moderate": round(float(cuts[0]), 6),
        "high": round(float(cuts[1]), 6),
        "severe": round(float(cuts[2]), 6),
        "definition": "low < P25, moderate < P60, high < P85, severe >= P85 of train targets",
    }


def _distribution(frame: pd.DataFrame) -> list[dict]:
    counts = frame["congestion_level"].value_counts()
    total = len(frame)
    return [
        {
            "level": level,
            "label": LEVEL_LABELS[level],
            "count": int(counts.get(level, 0)),
            "share": round(counts.get(level, 0) / total * 100.0, 2) if total else 0.0,
        }
        for level in LEVELS
    ]


def _locations_table(frame: pd.DataFrame) -> pd.DataFrame:
    return (
        frame.groupby("location_id")
        .agg(avg_volume=(TARGET, "mean"), max_volume=(TARGET, "max"), sample_count=(TARGET, "size"))
        .reset_index()
    )


def _latest_per_location(frame: pd.DataFrame) -> pd.DataFrame:
    frame = frame.sort_values("sample_index")
    idx = frame.groupby("location_id")["sample_index"].idxmax()
    return frame.loc[idx]


def summary(split: str) -> dict:
    ensure_loaded()
    df: pd.DataFrame = CACHE["df"]
    frame = df if split == "all" else df[df["split"] == split]
    if frame.empty:
        return {"split": split, "rows": 0}

    latest = _latest_per_location(frame)
    loc_tab = _locations_table(frame).copy()
    latest_vol = latest.set_index("location_id")[TARGET]
    loc_tab["latest_volume"] = loc_tab["location_id"].map(latest_vol)
    loc_tab["latest_level"] = [level_for_volume(float(v), CACHE["cuts"]) for v in loc_tab["latest_volume"]]
    loc_tab = loc_tab.sort_values("avg_volume", ascending=False)

    recent = latest.sort_values("location_id").head(12)
    target = frame[TARGET]
    peak_row = frame.loc[target.idxmax()]
    trough_row = frame.loc[target.idxmin()]
    return {
        "split": split,
        "rows": int(len(frame)),
        "locations": int(frame["location_id"].nunique()),
        "sequence_length": int(frame["sample_index"].max() + 1),
        "avg_volume": round(float(target.mean()), 6),
        "min_volume": round(float(target.min()), 6),
        "max_volume": round(float(target.max()), 6),
        "std_volume": round(float(target.std()), 6),
        "distribution": _distribution(frame),
        "thresholds": threshold_table(),
        "top_locations": loc_tab.head(8).to_dict(orient="records"),
        "location_status": [
            {
                "location_id": int(row["location_id"]),
                "latest_sample_index": int(row["sample_index"]),
                "latest_volume": round(float(row[TARGET]), 6),
                "latest_level": level_for_volume(float(row[TARGET]), CACHE["cuts"]),
            }
            for _, row in latest.sort_values("location_id").iterrows()
        ],
        "recent": [row_to_dict(row) for _, row in recent.iterrows()],
        "peak_row": {
            "location_id": int(peak_row["location_id"]),
            "sample_index": int(peak_row["sample_index"]),
            "hour_of_day": int(peak_row["hour_of_day"]) if peak_row["hour_of_day"] >= 0 else None,
            "volume": round(float(peak_row[TARGET]), 6),
        },
        "trough_row": {
            "location_id": int(trough_row["location_id"]),
            "sample_index": int(trough_row["sample_index"]),
            "hour_of_day": int(trough_row["hour_of_day"]) if trough_row["hour_of_day"] >= 0 else None,
            "volume": round(float(trough_row[TARGET]), 6),
        },
    }


def _downsample_indices(n: int, max_points: int) -> np.ndarray:
    if n <= max_points:
        return np.arange(n)
    step = int(np.ceil(n / max_points))
    return np.unique(np.concatenate([np.arange(0, n, step), [n - 1]]))


def analytics(split: str, location_id: int | None = None) -> dict:
    ensure_loaded()
    df: pd.DataFrame = CACHE["df"]
    frame = df if split == "all" else df[df["split"] == split]
    if location_id is not None:
        frame = frame[frame["location_id"] == location_id]
        if frame.empty:
            return {"split": split, "location_id": location_id, "rows": 0}
        base = {"split": split, "location_id": location_id}
    else:
        base = {"split": split}
    if frame.empty:
        base["rows"] = 0
        return base

    trend_frame = frame.groupby("sample_index")[TARGET].mean().reset_index()
    trend_frame = trend_frame.iloc[_downsample_indices(len(trend_frame), 180)]
    trend = [
        {"sequence_index": int(row["sample_index"]), "avg_volume": round(float(row[TARGET]), 6)}
        for _, row in trend_frame.iterrows()
    ]

    hourly_frame = frame[frame["hour_of_day"] >= 0].groupby("hour_of_day")[TARGET].agg(["mean", "size"])
    hourly = [
        {
            "hour": int(hour),
            "label": f"{int(hour):02d}:00-{int(hour):02d}:15",
            "avg_volume": round(float(row["mean"]), 6),
            "count": int(row["size"]),
        }
        for hour, row in hourly_frame.iterrows()
    ]

    lag1 = frame[LAG_COLS[-1]].astype(float)
    corr = float(np.corrcoef(lag1.to_numpy(), frame[TARGET].to_numpy())[0, 1])
    loc_tab = _locations_table(frame).sort_values("avg_volume", ascending=False)

    return {
        **base,
        "rows": int(len(frame)),
        "trend": trend,
        "hourly": hourly,
        "distribution": _distribution(frame),
        "peak_hours": sorted(hourly, key=lambda x: x["avg_volume"], reverse=True)[:5],
        "lag1_correlation": round(corr, 4),
        "thresholds": threshold_table(),
        "top_locations": loc_tab.head(6).to_dict(orient="records"),
        "lowest_locations": loc_tab.tail(3).iloc[::-1].to_dict(orient="records"),
    }


def history(
    split: str | None,
    location_id: int | None,
    level: str | None,
    order: str,
    limit: int,
    offset: int,
    sort: str = "sample_index",
    search: str | None = None,
) -> dict:
    ensure_loaded()
    df: pd.DataFrame = CACHE["df"]
    frame = df
    if split and split != "all":
        frame = frame[frame["split"] == split]
    if location_id is not None:
        frame = frame[frame["location_id"] == location_id]
    if level:
        frame = frame[frame["congestion_level"] == level]

    query = (search or "").strip().lower()
    if query:
        volume_text = frame[TARGET].astype(str)
        mask = (
            frame["location_id"].astype(str).str.contains(query, na=False, regex=False)
            | frame["sample_index"].astype(str).str.contains(query, na=False, regex=False)
            | frame["split"].str.lower().str.contains(query, na=False, regex=False)
            | frame["congestion_level"].str.lower().str.contains(query, na=False, regex=False)
            | volume_text.str.contains(query, na=False, regex=False)
        )
        frame = frame[mask]

    total = int(len(frame))

    target_series = frame[TARGET]
    stats = {
        "rows": total,
        "avg_volume": round(float(target_series.mean()), 6) if total else None,
        "median_volume": round(float(target_series.median()), 6) if total else None,
        "min_volume": round(float(target_series.min()), 6) if total else None,
        "max_volume": round(float(target_series.max()), 6) if total else None,
        "std_volume": round(float(target_series.std()), 6) if total else None,
        "distribution": _distribution(frame) if total else [],
        "traffic_range": round(float(target_series.max() - target_series.min()), 6) if total else None,
    }

    sort_key = TARGET if sort == "volume" else sort
    valid_sorts = {TARGET, "sample_index", "location_id", "split"}
    if sort_key not in valid_sorts:
        sort_key = TARGET
    ascending = order == "asc"
    secondary = ["location_id", "sample_index"] if sort_key != "sample_index" else ["location_id"]
    frame = frame.sort_values([sort_key, *secondary], ascending=ascending)
    window = frame.iloc[offset: offset + limit]
    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "filters": {
            "split": split,
            "location_id": location_id,
            "level": level,
            "order": order,
            "sort": sort,
            "search": search or None,
        },
        "stats": stats,
        "has_more": bool(offset + len(window) < total),
        "rows": [_history_row_to_dict(row) for _, row in window.iterrows()],
    }


def _history_row_to_dict(row: pd.Series) -> dict:
    data = row_to_dict(row)
    data["lags"] = [round(float(row[col]), 6) for col in LAG_COLS]
    return data


def samples(location_id: int, split: str, limit: int, offset: int) -> dict:
    ensure_loaded()
    df: pd.DataFrame = CACHE["df"]
    frame = df[(df["location_id"] == location_id) & (df["split"] == split)].sort_values("sample_index")
    total = int(len(frame))
    window = frame.iloc[offset: offset + limit]
    return {
        "location_id": location_id,
        "split": split,
        "total": total,
        "offset": offset,
        "limit": limit,
        "rows": [
            {
                "sample_index": int(row["sample_index"]),
                "hour_of_day": int(row["hour_of_day"]) if row["hour_of_day"] >= 0 else None,
                "volume": round(float(row[TARGET]), 6),
                "lag_1": round(float(row[LAG_COLS[-1]]), 6),
            }
            for _, row in window.iterrows()
        ],
    }


def predict(location_id: int, split: str, sample_index: int, overrides: dict[str, float]) -> dict:
    ensure_loaded()
    pipeline = CACHE["pipeline"]
    metadata = CACHE["metadata"]
    if pipeline is None or metadata is None:
        return {"error": "model_artifacts_missing"}

    df: pd.DataFrame = CACHE["df"]
    row_mask = (
        (df["split"] == split)
        & (df["location_id"] == location_id)
        & (df["sample_index"] == sample_index)
    )
    rows = df[row_mask]
    if rows.empty:
        return {"error": "row_not_found"}

    row = rows.iloc[0].copy()
    applied: dict[str, float] = {}
    for key, value in overrides.items():
        row[key] = float(value)
        applied[key] = float(value)

    X = row[list(FEATURES)].to_frame().T
    volume = float(pipeline.predict(X)[0])
    actual = float(row[TARGET])
    cuts = CACHE["cuts"]

    return {
        "input": {
            "split": split,
            "location_id": int(row["location_id"]),
            "sample_index": int(row["sample_index"]),
            "hour_of_day": int(row["hour_of_day"]) if row["hour_of_day"] >= 0 else None,
        },
        "overrides_applied": applied,
        "prediction": {
            "volume": round(volume, 6),
            "congestion_level": level_for_volume(volume, cuts),
            "congestion_label": LEVEL_LABELS[level_for_volume(volume, cuts)],
        },
        "actual": {
            "volume": round(actual, 6),
            "congestion_level": row["congestion_level"],
            "congestion_label": LEVEL_LABELS[row["congestion_level"]],
        },
        "lags_used": {col: round(float(row[col]), 6) for col in LAG_COLS},
        "model": {
            "name": metadata["name"],
            "version": metadata["version"],
            "algorithm": metadata["algorithm"],
            "trained_at": metadata["trained_at"],
            "test_metrics": metadata["metrics"]["test"],
            "cut_points": [round(float(c), 6) for c in cuts],
        },
    }


def info() -> dict:
    ensure_loaded()
    df: pd.DataFrame = CACHE["df"]
    metadata = CACHE["metadata"]
    pipeline = CACHE["pipeline"]
    path = dataset_path()

    hour_probe = float((df[[f"feature_{i}" for i in range(15, 39)]].sum(axis=1) == 1).mean())
    model_block = {
        "available": bool(pipeline is not None and metadata),
        "name": (metadata or {}).get("name"),
        "version": (metadata or {}).get("version"),
        "algorithm": (metadata or {}).get("algorithm"),
        "trained_at": (metadata or {}).get("trained_at"),
        "target": (metadata or {}).get("target"),
        "target_unit": (metadata or {}).get("target_unit"),
        "runtime": (metadata or {}).get("runtime"),
        "test_metrics": (metadata or {}).get("metrics", {}).get("test"),
        "validation": (metadata or {}).get("metrics", {}).get("selected_val"),
        "baseline_test": (metadata or {}).get("metrics", {}).get("baseline_ridge_test"),
        "cuts": [round(float(c), 6) for c in CACHE["cuts"]],
    }

    features_desc = [
        {"range": "feature_0–feature_9", "description": "Traffic readings at the 10 most recent 15-min steps (feature_9 = most recent)."},
        {"range": "feature_15–feature_38", "description": f"Hour-of-day one-hot, 24 columns (verified single-active on {round(hour_probe * 100, 1)}% of rows; cycles within each location's continuous window)."},
        {"range": "feature_10–feature_14", "description": "Remaining day/context indicators (source docs list a weekday one-hot among the 47 features; exact column boundaries are not explicitly annotated in the export)."},
        {"range": "feature_39–feature_47", "description": "Per-location constants (road direction / name / lane attributes per source docs)."},
        {"range": "traffic_volume", "description": "TARGET: traffic index 15 minutes ahead (0–1 normalized in this export)."},
    ]

    def _target_stats(part: pd.DataFrame) -> dict:
        series = part[TARGET]
        return {
            "n": int(series.size),
            "mean": round(float(series.mean()), 6),
            "std": round(float(series.std()), 6),
            "min": round(float(series.min()), 6),
            "max": round(float(series.max()), 6),
        }

    preview = df.sort_values(["split", "location_id", "sample_index"]).head(8)

    return {
        "dataset": {
            "file_name": path.name,
            "file_path": str(path),
            "sha256": sha256_file(path)[:16],
            "size_mb": round(path.stat().st_size / 1e6, 2),
            "rows": int(len(df)),
            "columns": int(len(df.columns)),
            "feature_columns": len(FEATURES),
            "locations": int(df["location_id"].nunique()),
            "train_rows": int((df["split"] == "train").sum()),
            "test_rows": int((df["split"] == "test").sum()),
            "missing_cells": int(df.isna().sum().sum()),
            "duplicate_rows": int(df.duplicated(FEATURES).sum()),
            "target_column": TARGET,
            "adjacency_file": ADJACENCY_PATH.name if ADJACENCY_PATH.exists() else None,
            "adjacency_size": f"{len(CACHE['edges'])} undirected edges derived from the readable adjacency matrix.",
            "unit_note": "Traffic index values are normalized to the source export's 0–1 scale; they are not absolute vehicle counts.",
            "cadence_note": "15-minute cadence; train = 1261 contiguous quarter-hours per location, test = a disjoint contiguous 840 block.",
            "source_doc": "traffic+flow+forecasting/Traffic Flow Prediction Dataset.docx",
            "citation": "Zhao, Gkountouna, Pfoser. ACM TSAS 5(3), 2019. DOI:10.1145/3339823",
        },
        "feature_blocks": features_desc,
        "feature_dictionary": CACHE.get("feature_dictionary", []),
        "period": CACHE.get("period"),
        "target": {"train": _target_stats(df[df['split'] == 'train']), "test": _target_stats(df[df['split'] == 'test'])},
        "preview_rows": [
            {
                **row_to_dict(row, include_lags=False),
                "feature_9": round(float(row[LAG_COLS[-1]]), 6),
            }
            for _, row in preview.iterrows()
        ],
        "graph": {
            "adjacency_file": ADJACENCY_PATH.name if ADJACENCY_PATH.exists() else None,
            "nodes": int(df["location_id"].nunique()),
            "edges": len(CACHE["edges"]),
            "loaded": bool(CACHE["edges"]),
            "used_by_model": False,
            "used_by_model_note": "The regressor consumes only the 48 flat feature columns of each window. The adjacency matrix is loaded for display/exploration and is NOT an input at training or inference time.",
            "edges_list": CACHE["edges"],
        },
        "thresholds": threshold_table(),
        "model": model_block,
    }
