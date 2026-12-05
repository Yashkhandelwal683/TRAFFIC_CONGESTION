"""
Train and evaluate the real SADG traffic-volume regressor on the actual dataset.

Strategy (documented, leakage-aware):
- Uses the dataset's own disjoint train/test partitions (verified: zero shared feature vectors).
- Internal chronological validation = last 10% of train indices per location (candidate selection only).
- Candidate models: Ridge (linear baseline), RandomForest, HistGradientBoosting.
- Best candidate (by validation RMSE) is re-fit on the FULL train partition and evaluated once
  on the official held-out test partition; metrics are reported exactly as measured.
- Congestion thresholds are train-partition quantiles (documented cut-based), applied at inference.
- Artifacts: model/traffic_congestion_model.pkl (fitted sklearn pipeline: imputer + model)
  + model/metadata.json (features, thresholds, metrics, dataset identity incl. sha256, versions).
"""

from __future__ import annotations

import json
import platform
import sys
import time
import warnings
from datetime import datetime, timezone

warnings.filterwarnings("ignore")

import joblib
import numpy as np
import sklearn
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline

from preprocessing import (
    FEATURES,
    MODEL_DIR,
    MODEL_NAME,
    MODEL_VERSION,
    TARGET,
    build_metadata,
    chronological_val_mask,
    load_dataset,
    train_quantiles,
)


def evaluate(pipeline: Pipeline, X, y) -> dict:
    pred = pipeline.predict(X)
    mae = float(mean_absolute_error(y, pred))
    rmse = float(np.sqrt(mean_squared_error(y, pred)))
    r2 = float(r2_score(y, pred))
    return {"mae": round(mae, 6), "rmse": round(rmse, 6), "r2": round(r2, 6), "n": int(len(y))}


def build_candidates():
    seed = 42
    return {
        "ridge": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("model", Ridge(alpha=1.0, random_state=seed)),
        ]),
        "random_forest": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("model", RandomForestRegressor(
                n_estimators=300, max_depth=None, min_samples_leaf=2,
                random_state=seed, n_jobs=-1)),
        ]),
        "hist_gradient_boosting": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("model", HistGradientBoostingRegressor(
                max_iter=400, learning_rate=0.06, max_leaf_nodes=31, l2_regularization=1.0,
                early_stopping=False, random_state=seed)),
        ]),
    }


def main() -> None:
    t0 = time.time()
    df = load_dataset()
    train_mask = df["split"] == "train"
    test_mask = df["split"] == "test"

    df_train = df[train_mask]
    df_test = df[test_mask]

    val_mask = chronological_val_mask(df_train, frac=0.10)
    fit_df = df_train.loc[~val_mask]
    val_df = df_train.loc[val_mask]

    X_fit = fit_df[FEATURES]
    y_fit = fit_df[TARGET]
    X_val = val_df[FEATURES]
    y_val = val_df[TARGET]
    X_test = df_test[FEATURES]
    y_test = df_test[TARGET]

    print(f"rows: fit={len(fit_df)}  val={len(val_df)}  test={len(df_test)}")

    candidates = build_candidates()
    val_metrics: dict[str, dict] = {}
    for name, pipeline in candidates.items():
        t = time.time()
        pipeline.fit(X_fit, y_fit)
        metrics = evaluate(pipeline, X_val, y_val)
        val_metrics[name] = metrics
        print(f"  candidate {name}: val={metrics}  ({time.time() - t:.1f}s)")

    best_name = min(val_metrics, key=lambda n: val_metrics[n]["rmse"])
    print(f"selected candidate by val RMSE: {best_name}")

    final_pipeline = build_candidates()[best_name]
    t = time.time()
    final_pipeline.fit(df_train[FEATURES], df_train[TARGET])
    print(f"refit on full train partition ({time.time() - t:.1f}s)")

    test_metrics = evaluate(final_pipeline, X_test, y_test)
    print(f"official held-out test metrics: {test_metrics}")

    baseline = build_candidates()["ridge"]
    baseline.fit(df_train[FEATURES], df_train[TARGET])
    baseline_test = evaluate(baseline, X_test, y_test)
    print(f"ridge baseline on test: {baseline_test}")

    cuts = train_quantiles(df_train)
    print(f"congestion cuts (train quantiles): {tuple(round(c, 4) for c in cuts)}")

    now = datetime.now(timezone.utc).isoformat()
    metadata = build_metadata(
        df=df,
        chosen_algorithm=best_name,
        test_metrics=test_metrics,
        val_metrics={best_name: val_metrics[best_name],
                     **{k: v for k, v in val_metrics.items() if k != best_name}},
        baseline_metrics=baseline_test,
        cuts=tuple(float(c) for c in cuts),
        trained_at=now,
    )
    metadata["metrics"]["selected_val"] = {
        "selected": best_name,
        "candidates": val_metrics,
    }
    metadata["runtime"] = {
        "python": platform.python_version(),
        "sklearn": sklearn.__version__,
        "numpy": np.__version__,
    }

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    model_path = MODEL_DIR / "traffic_congestion_model.pkl"
    joblib.dump(final_pipeline, model_path)
    metadata_path = MODEL_DIR / "metadata.json"
    metadata_path.write_text(json.dumps(metadata, indent=2))

    report = {
        "model_file": str(model_path),
        "metadata_file": str(metadata_path),
        "selected": best_name,
        "val": val_metrics,
        "test": test_metrics,
        "baseline_test": baseline_test,
        "cuts": list(map(float, cuts)),
        "seconds": round(time.time() - t0, 1),
        "name": MODEL_NAME,
        "version": MODEL_VERSION,
    }
    (MODEL_DIR / "training_report.json").write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
