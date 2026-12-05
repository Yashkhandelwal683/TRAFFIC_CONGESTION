"""
Standalone inference for the trained SADG traffic-volume model.

Loads the exact artifacts produced by train_model.py (fitted pipeline + metadata + dataset row)
so that CLI testing uses the same preprocessing chain as the API.

Usage:
  python predict.py --location 0 --sample-index 800 --split test
  python predict.py --location 0 --sample-index 800 --split test \
      --override feature_9=0.55 --override feature_8=0.40
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import joblib
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))

from preprocessing import (  # noqa: E402
    FEATURES,
    LAG_COLS,
    MODEL_DIR,
    TARGET,
    hour_of_day,
    load_dataset,
    level_for_volume,
)


def load_artifacts(model_dir: Path | None = None):
    model_dir = model_dir or MODEL_DIR
    pipeline = joblib.load(model_dir / "traffic_congestion_model.pkl")
    metadata = json.loads((model_dir / "metadata.json").read_text())
    return pipeline, metadata


def predict_for_row(df: pd.DataFrame, pipeline, cuts, row) -> dict:
    X = row[FEATURES].to_numpy(dtype=float).reshape(1, -1)
    volume = float(pipeline.predict(X)[0])
    actual = float(row[TARGET])
    return {
        "input": {
            "split": row["split"],
            "location_id": int(row["location_id"]),
            "sample_index": int(row["sample_index"]),
            "hour_of_day": int(hour_of_day(row.to_frame().T).iloc[0]),
        },
        "prediction": {
            "volume": round(volume, 6),
            "congestion_level": level_for_volume(volume, cuts),
            "level_source": "train-quantile cuts: "
                            + " / ".join(f"{c:.4f}" for c in cuts),
        },
        "actual": {
            "volume": round(actual, 6),
            "congestion_level": level_for_volume(actual, cuts),
        },
        "lags_used": {col: round(float(row[col]), 6) for col in LAG_COLS},
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Predict next traffic index for a dataset window")
    parser.add_argument("--dataset", type=str, default=None, help="CSV path override")
    parser.add_argument("--location", type=int, required=True)
    parser.add_argument("--sample-index", type=int, required=True)
    parser.add_argument("--split", type=str, default="test", choices=["train", "test"])
    parser.add_argument(
        "--override", action="append", default=[],
        help="Override a lag feature, e.g. --override feature_9=0.55 (only feature_0..feature_9)",
    )
    args = parser.parse_args()

    df = load_dataset(args.dataset)
    row_mask = (
        (df["split"] == args.split)
        & (df["location_id"] == args.location)
        & (df["sample_index"] == args.sample_index)
    )
    rows = df[row_mask]
    if rows.empty:
        available = df[df["split"] == args.split]["sample_index"]
        raise SystemExit(
            f"key not found: split={args.split} location={args.location} sample_index={args.sample_index}"
            f" (available sample_index range: {available.min()}..{available.max()})"
        )
    row = rows.iloc[0].copy()

    overrides: dict[str, float] = {}
    for item in args.override:
        key, _, raw = item.partition("=")
        key = key.strip()
        if key not in LAG_COLS:
            raise SystemExit(f"only lag features {LAG_COLS[0]}..{LAG_COLS[-1]} may be overridden, got '{key}'")
        value = float(raw)
        if value < 0 or value > 1:
            raise SystemExit("override values must be within the dataset scale [0, 1]")
        overrides[key] = value
        row[key] = value

    pipeline, metadata = load_artifacts()
    cuts = tuple(metadata["cuts"])
    result = predict_for_row(df, pipeline, cuts, row)
    result["overrides_applied"] = overrides
    result["model"] = {
        "name": metadata["name"],
        "version": metadata["version"],
        "algorithm": metadata["algorithm"],
        "test_metrics": metadata["metrics"]["test"],
        "trained_at": metadata["trained_at"],
    }
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
