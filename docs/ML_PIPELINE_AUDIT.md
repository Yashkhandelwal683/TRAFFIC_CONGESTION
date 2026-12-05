# ML PIPELINE AUDIT — two distinct predictors

Audit date: 2026-11-14

The repository contains **two different traffic models trained on two different datasets with two different targets**. They must not be mixed.

## A. Metro Interstate model (legacy/assignment pipeline)

| Item | Verified value |
|---|---|
| Dataset | `data/raw/traffic.csv` — Metro Interstate Traffic Volume, 48,204 hourly rows, 9 columns |
| Target | `traffic_volume` = actual hourly vehicle count (0–7280) |
| Weather features | yes (`temp`, `rain_1h`, `snow_1h`, `clouds_all`, `weather_main`, `weather_description`) |
| Feature count | 22 |
| Split | chronological 70/15/15 |
| Selected model | RandomForestRegressor (50 trees, depth 12), Ridge baseline |
| Test metrics (per PROJECT_GUIDE) | MAE 153.51, RMSE 238.85, R² 0.9854 |
| Artifact | `backend/ml/traffic_prediction/model.pkl` (13.5 MB bundle) |
| Runtime path | `backend/app/services/prediction.py` → `/api/v1/traffic/predict` |
| Frontend usage | Not charted by the SADG dashboard pages |

Features include calendar fields, weather encodings, lags `1/2/3/24/168h`, and shifted rolling means/stds `3/24/168h`. Rolling features are shifted by one hour to avoid target leakage.

Limitations: weather at inference uses training medians/modes; confidence is a heuristic `test_r2 × 0.9^(horizon−1)`; multi-step is recursive; junctions are synthetic (`1`).

## B. SADG model (current real-data dashboard pipeline)

| Item | Verified value |
|---|---|
| Dataset | `traffic_dataset_readable.csv` — 75,636 rows × 52 cols, 36 sensors, 15-minute cadence |
| Target | `traffic_volume` = normalized traffic index (0–1), not vehicle count |
| Feature count | 48 (`feature_0..feature_47`) |
| Train rows | 45,396 (36 locations × 1,261 windows) |
| Test rows | 30,240 (36 × 840, disjoint windows) |
| Validation | last 10% of train indices per location (chronological) |
| Candidates | Ridge, RandomForest (300 trees), HistGradientBoosting (400 iters, lr 0.06) |
| Selected | HistGradientBoosting by validation RMSE |
| Validation metrics | Ridge 0.029009 / 0.044697 / 0.951727; RF 0.020744 / 0.032548 / 0.974403; HGB 0.021081 / 0.032367 / 0.974687 |
| Test metrics | MAE 0.024485, RMSE 0.036135, R² 0.968770, n 30,240 |
| Ridge test baseline | MAE 0.030858, RMSE 0.045451, R² 0.950592 |
| Congestion cuts | P25 0.126576, P60 0.352172, P85 0.522653 (train targets) |
| Artifacts | `backend/ml/model/traffic_congestion_model.pkl`, `metadata.json`, `training_report.json` |
| Runtime path | `backend/app/services/ml_state.py` → `/api/ml/*` |
| Trained at | 2026-10-23T06:39:07Z, 63 s |

Feature taxonomy: `feature_0..9` = ten most recent 15-min readings (`feature_9` = t−15 min); `feature_15..38` = 24-column hour-of-day one-hot (verified single-active on 100% of rows); `feature_10..14` = remaining day/context indicators; `feature_39..47` = per-location road/lane constants.

## C. Reconciliation decisions

1. The dashboard uses pipeline B (`/api/ml/*`). Pipeline A is retained for backward compatibility and the legacy assignment endpoints.
2. The new video/camera module produces **actual vehicle counts** (per crossing/observation), not the SADG normalized index. Counts therefore live in separate tables and are never written into `traffic_dataset_readable.csv`.
3. Video-derived counts must not be fed into the SADG regressor as if they were its normalized target. Bridging uses a separate, explicitly labelled observation forecaster.
4. The adjacency matrix (43 edges) is loaded for exploration only; it is not a model input.
5. No metrics are hard-coded in the UI; the app reads `metadata.json` / `training_report.json`.
6. No model is retrained here. The existing SADG artifact remains the active analytics model.

## D. Dataset A status (vehicle detection)

`backend/ml/vehicle_detection/` is empty. The documented ~4,462-image VOC dataset is **not present**. Therefore:
- Detection uses pretrained Ultralytics YOLO with COCO vehicle classes (`car`, `motorcycle`, `bus`, `truck`).
- No custom-detector accuracy is claimed.
- Custom training remains BLOCKED until Dataset A is supplied.
