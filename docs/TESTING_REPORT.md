# TESTING REPORT

Date: 2026-11-14
Environment: macOS (Apple Silicon), Python 3.14.4 in `backend/venv`,
Node v20.20.0 / npm 10.8.2, SQLite (`backend/traffic.db`).

## Summary

| Check | Command | Result |
|---|---|---|
| Backend test suite | `cd backend && ./venv/bin/python -m pytest tests -q -p no:warnings` | **36 passed** in 12.18 s (warm model cache) |
| Frontend production build | `cd frontend && npm run build` | **success**, 2309 modules, 9.71 s |
| Real YOLO still-image inference | standard Ultralytics bus sample | 1 bus, confidence **0.8734** |
| Real YOLO + ByteTrack video E2E | 36-frame synthetic moving-bus clip | **completed**, 36/36 frames, 1 bus crossing |
| Production DB row safety | SQLite count query | `traffic_logs` 720, `prediction_logs` 13, new tables 0 |
| DB schema creation | SQLite table/index query | 7 tables, all expected indexes present |

The first cold run of the full suite took 56.58 s because it loaded the YOLO
weights; subsequent warm runs take about 13 s.

## Automated tests

### Existing regression suite — 19 tests (unchanged)

`backend/tests/test_api.py`, `test_prediction_service.py`, plus fixtures in
`conftest.py`. All original tests still pass; no existing endpoint or DB
table was modified.

### New: `backend/tests/test_camera_services.py` — 7 tests

| Test | What it proves |
|---|---|
| `test_horizontal_line_counts_once_with_direction_and_lane` | horizontal crossing, direction, lane mapping, one count per track |
| `test_vertical_line_direction_and_reverse_track` | vertical directions and per-lane mapping |
| `test_line_counter_does_not_arm_near_line_or_age_cleans_tracks` | near-line tracks are not armed; stale tracks are aged out |
| `test_congestion_threshold_boundaries` | exact 0.35 / 0.65 / 0.85 boundaries and reason text |
| `test_signal_simulation_respects_cycle_and_bounds` | green sum, min/max bounds, demand ordering, advisory flag |
| `test_signal_zero_demand_uses_equal_split` | zero-demand fallback |
| `test_forecast_rising_series_and_empty_series` | monotone rising forecast and honest empty history |

### New: `backend/tests/test_vision_api.py` — 5 tests

| Test | What it proves |
|---|---|
| `test_vision_status_reports_classes` | detector metadata + four vehicle classes |
| `test_vision_rejects_invalid_base64` | `400` for malformed base64 |
| `test_vision_rejects_empty_or_wrong_upload` | `400` for empty and non-image uploads |
| `test_vision_legacy_upload_rejects_wrong_type` | legacy alias keeps validation |
| `test_vision_valid_small_image_responds_or_reports_model_unavailable` | valid image returns a real response (`200`) or explicit `503`; never a fabricated count |

### New: `backend/tests/test_video_api.py` — 5 tests

| Test | What it proves |
|---|---|
| `test_video_upload_runs_pipeline_and_persists_results` | upload → background job → crossings/observations/congestion → forecast → signal → preview/output → job list → delete cleanup |
| `test_video_upload_rejects_unsupported_extension` | `400` for `.txt` |
| `test_video_unknown_job_returns_404` | status/result/preview `404` |
| `test_video_rejects_invalid_form_values` | `422` for `lane_count=0` |
| `test_signal_and_traffic_endpoints` | signal save/latest, observation history/congestion, forecast, ML metrics |

The video pipeline test uses a **deterministic fake detector** (monkeypatched
`vision.track_frame`) and a synthetic OpenCV video, so it does not depend on
the network or YOLO accuracy. It writes to a temporary SQLite database and
temporary upload/processed directories, so production data is not touched.

## Real-model verification (manual, not part of pytest)

### Still image

Temporary download of the public Ultralytics sample image
`https://ultralytics.com/images/bus.jpg` (137 KB, deleted/not stored in the
project) was passed through `app.services.vision.detect_image_bytes`:

```
size 810 x 1080
counts {'car': 0, 'motorcycle': 0, 'bus': 1, 'truck': 0, 'total': 1}
detections [('bus', 0.8734)]
```

This confirms real COCO inference and annotated preview generation.

### Video: YOLO + ByteTrack + virtual line

A 36-frame, 10 fps synthetic clip was built by cropping the detected bus and
moving it vertically across a horizontal line at 50% height. It was uploaded
through `POST /api/video/upload` against a **temporary test database**:

| Observation | Result |
|---|---|
| Upload | `200`, job queued |
| Processing | `completed`, 36/36 frames, 3.6 s video |
| Unique vehicles | 1 bus |
| Track id | 3 |
| Crossing | frame 14, 1.4 s, `towards_bottom`, lane 1 |
| Observations saved | 1 |
| Congestion rows | 2 (road-level + lane-level), both `low`, density ratio 0.2 |
| Forecast | 3 advisory steps, each predicted 1.0 |
| Signal | demand-weighted allocation generated |
| Delete | job and child rows removed |

Harness note: the first ad-hoc E2E helper script printed the signal row with
an incorrect key (`allocation` instead of `after.allocation`) **after** all
pipeline and persistence checks had passed. The key was inspected directly
afterwards; the deterministic API test (`test_signal_and_traffic_endpoints`)
asserts the real response shape.

### Dependencies discovered during real tracking

Ultralytics auto-installed `lap>=0.5.12` for ByteTrack on the first real
tracking run. It was added to `backend/requirements.txt`. The COCO weights
`yolov8n.pt` (~6 MB) downloaded to `backend/yolov8n.pt` on first inference.

## Database verification

Production database after implementation:

```
traffic_logs          720
prediction_logs        13
video_jobs              0
vehicle_crossings       0
vehicle_observations    0
congestion_records      0
signal_simulations      0
```

The new tables exist with indexes, and the pre-existing row counts are
unchanged. A backup exists at
`data/processed/backups/traffic_db_pre_features_20261114_115244.bak`.

## Frontend verification

`npm run build` succeeds. New lazy chunk:
`VideoAnalysis-DgoY674t.js` (23.45 kB, 6.03 kB gzip). The route `/video`
and the "Video Analysis" navigation item are present; existing routes are
unchanged. The page uses the existing Card/Button/Badge/DataTable/EmptyState
components and the existing theme, so it inherits the responsive shell.

## Honest limitations of this test run

- Automated video tests use a fake detector, not real YOLO, to stay
  deterministic/offline. Real YOLO was verified manually with one image and
  one synthetic clip, not with a labelled traffic-video benchmark.
- No custom detector accuracy, mAP, precision or recall is claimed: Dataset A
  is absent.
- The forecast is a labelled heuristic, not a trained ML model; its future
  accuracy is not claimed.
- Signal recommendations are simulated/advisory and do not actuate hardware.
- The synthetic clip contains one bus; multi-vehicle occlusion, night scenes,
  rain and camera shake are not covered by these tests.
