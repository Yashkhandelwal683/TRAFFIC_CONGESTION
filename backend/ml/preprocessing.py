"""
Chronic modeling primitives for the SADG Traffic Flow dataset.

Dataset (per official documentation in traffic+flow+forecasting/Traffic Flow Prediction Dataset.docx):
- Traffic volume measured every 15 minutes at 36 sensor locations (Northern Virginia / Washington D.C. region).
- Target: traffic index 15 minutes into the future (normalized by the source export).
- 36 x 48 input matrices per quarter-hour window; splits: train = 1261 contiguous quarter-hours, test = a disjoint
  contiguous set of 840 quarter-hours (index spaces overlap between splits but refer to DIFFERENT windows,
  verified: zero feature vectors shared between splits).
- Feature taxonomy (source docs): 10 most recent volumes, weekday (7), hour of day (24), road direction (4),
  lanes (1), road name (1). Empirical verification pins the hour-of-day block to feature_15..feature_38
  (24 one-hot columns cycling with a 96-slot period); feature_39 (values 1..5) = lanes code, feature_40..47 =
  per-location constants (road / direction codes). feature_10..14 are the remaining day/context indicators.
"""

from __future__ import annotations

import hashlib
import json
import os
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

DEFAULT_DATASET = Path(__file__).resolve().parents[2] / "traffic_dataset_readable.csv"
MODEL_DIR = Path(__file__).resolve().parent / "model"

FEATURES = [f"feature_{i}" for i in range(48)]
LAG_COLS = FEATURES[:10]  # feature_0..feature_9; feature_9 is the most recent observation (t-1)
HOUR_BLOCK = FEATURES[15:39]  # feature_15..feature_38: 24 verified hour-of-day one-hot cols
LANE_COL = "feature_39"
CONTEXT_CONST_COLS = ["feature_40", "feature_41", "feature_42", "feature_43", "feature_44",
                      "feature_45", "feature_46", "feature_47"]
TARGET = "traffic_volume"
GROUP_KEYS = ["split", "location_id", "sample_index"]

MODEL_NAME = "SADG Traffic Volume Regressor"
MODEL_VERSION = "1.0.0"


def dataset_path() -> Path:
    override = os.environ.get("ML_DATASET_PATH")
    return Path(override) if override else DEFAULT_DATASET


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def load_dataset(path: Path | None = None) -> pd.DataFrame:
    path = path or dataset_path()
    df = pd.read_csv(path)
    df["split"] = df["split"].astype(str)
    for col in ("location_id", "sample_index"):
        df[col] = df[col].astype(int)
    df[TARGET] = df[TARGET].astype(float)
    return df


def hour_of_day(df: pd.DataFrame) -> pd.Series:
    """Verified hour-of-day one-hot block: feature_15..feature_38."""
    block = df[HOUR_BLOCK].to_numpy()
    hour = np.argmax(block, axis=1)
    has_any = block.max(axis=1) > 0.5
    return pd.Series(np.where(has_any, hour, -1), index=df.index, name="hour_of_day")


@dataclass(frozen=True)
class Thresholds:
    levels: tuple[str, ...] = ("low", "moderate", "high", "severe")
    labels: tuple[str, ...] = ("Low", "Moderate", "High", "Severe")
    cuts: tuple[float, float, float] = (0.25, 0.60, 0.85)  # quantile cut-points of train targets


def train_quantiles(df_train: pd.DataFrame) -> tuple[float, float, float]:
    """Quantile cut points derived ONLY from the train partition (avoids test leakage)."""
    q = df_train[TARGET].quantile(list(Thresholds.cuts)).values
    return float(q[0]), float(q[1]), float(q[2])


def level_for_volume(volume: float, cuts: tuple[float, float, float]) -> str:
    if volume < cuts[0]:
        return "low"
    if volume < cuts[1]:
        return "moderate"
    if volume < cuts[2]:
        return "high"
    return "severe"


LEVEL_LABELS = dict(zip(Thresholds.levels, Thresholds.labels))


def chronological_val_mask(df_train: pd.DataFrame, frac: float = 0.1) -> pd.Series:
    """
    Validation tail inside the provided train partition: the LAST `frac` of sample_index values per location.
    Keeps validation purely chronological (never future into train) and per-location consistent.
    """
    mask = pd.Series(False, index=df_train.index)
    max_by_loc = df_train.groupby("location_id")["sample_index"].transform("max")
    min_by_loc = df_train.groupby("location_id")["sample_index"].transform("min")
    threshold = min_by_loc + (max_by_loc - min_by_loc) * (1.0 - frac)
    mask[df_train["sample_index"] >= threshold] = True
    return mask


def build_metadata(
    df: pd.DataFrame,
    chosen_algorithm: str,
    test_metrics: dict,
    val_metrics: dict,
    baseline_metrics: dict,
    cuts: tuple[float, float, float],
    trained_at: str,
) -> dict:
    path = dataset_path()
    info = {
        "name": MODEL_NAME,
        "version": MODEL_VERSION,
        "algorithm": chosen_algorithm,
        "target": TARGET,
        "target_unit": "normalized traffic index (0..1 source scale); 15-minute cadence",
        "features": FEATURES,
        "feature_count": len(FEATURES),
        "lag_features": LAG_COLS,
        "hour_block_start": 15,
        "hour_block_end": 38,
        "threshold_source": f"train-partition quantiles P{int(Thresholds.cuts[0]*100)}/"
                            f"P{int(Thresholds.cuts[1]*100)}/P{int(Thresholds.cuts[2]*100)}",
        "cuts": list(cuts),
        "dataset": {
            "file_name": path.name,
            "file_path": str(path),
            "sha256": sha256_file(path)[:16],
            "size_mb": round(path.stat().st_size / 1e6, 2),
            "rows": int(len(df)),
            "columns": int(len(df.columns)),
            "locations": int(df["location_id"].nunique()),
            "train_rows": int((df["split"] == "train").sum()),
            "test_rows": int((df["split"] == "test").sum()),
            "missing_cells": int(df.isna().sum().sum()),
            "duplicate_rows": int(df.duplicated(subset=FEATURES).sum()),
            "note": "36 sensors x 15-min traffic index; train/test are disjoint contiguous windows.",
            "source_doc": "traffic+flow+forecasting/Traffic Flow Prediction Dataset.docx",
            "citation": "Zhao, Gkountouna, Pfoser. ACM TSAS 5(3), 2019. DOI:10.1145/3339823",
        },
        "metrics": {
            "selected_val": val_metrics,
            "test": test_metrics,
            "baseline_ridge_test": baseline_metrics,
        },
        "trained_at": trained_at,
    }
    return info
