# CURRENT STATUS — verified snapshot

Snapshot: 2026-11-14 (after the camera-observation module was implemented)

## Health checks actually run

| Check | Command | Result |
|---|---|---|
| Backend tests | `cd backend && ./venv/bin/python -m pytest tests -q -p no:warnings` | **36 passed** in 12.18 s |
| Frontend build | `cd frontend && npm run build` | success, 2309 modules |
| Real YOLO image inference | Ultralytics bus sample | 1 bus @ confidence 0.8734 |
| Real YOLO + ByteTrack E2E | 36-frame synthetic bus clip, temp DB | completed, 1 crossing, 36 frames |
| DB tables | `sqlite3 backend/traffic.db ".tables"` | 7 tables (2 old + 5 new) |
| DB baseline rows | `select count(*)` | `traffic_logs` 720, `prediction_logs` 13 (unchanged) |
| New table rows | `select count(*)` | all 0 before production uploads |
| DB backup | file check | `data/processed/backups/traffic_db_pre_features_20261114_115244.bak` |
| YOLO weights | file check | `backend/yolov8n.pt` (~6 MB, COCO) |
| Python deps | import check | `lap>=0.5.12` added for ByteTrack |

## Working now

- SADG dataset analytics and prediction UI (`/`, `/analytics`, `/map`,
  `/prediction`, `/history`, `/dataset`, `/model`).
- FastAPI ML endpoints computed from the real CSV + trained HistGradientBoosting artifact.
- Legacy assignment endpoints for image detection, logs, Metro-style prediction, stats.
- Image detection API with YOLOv8n COCO weights, four vehicle classes,
  bounding boxes, confidence and annotated JPEG preview (`/api/vision/*`).
- Video upload and background processing with ByteTrack persistent ids
  (`/api/video/*`).
- Virtual-line counting with direction and lane assignment, persisted per crossing.
- Interval observations, road/lane congestion records with capacity-ratio reason,
  advisory forecast and advisory signal allocation.
- Video Analysis page at `/video` with upload, preview, counts, crossings,
  observations, congestion, forecast and signal cards.
- Additive SQLite tables and indexes; existing data untouched.
- Backend test suite (36) and production frontend build.
- Light/dark responsive dashboard shell.

## Verified behaviour

- A real bus image produces `bus: 1` with confidence 0.8734.
- A real 36-frame moving-bus clip produced track id 3, one
  `towards_bottom` crossing in lane 1 at frame 14, one observation, two
  congestion rows (road + lane), three forecast steps and a signal allocation.
- Automated video tests use a deterministic fake detector so they remain
  offline/reproducible; real YOLO is verified separately.

## Still missing / blocked

- Custom detector training and custom accuracy: **BLOCKED** — Dataset A absent.
- Live RTSP camera ingestion: **BLOCKED** — no feed/credentials.
- Real GPS map: **BLOCKED** — dataset has no coordinates.
- Real traffic-light actuation: **out of scope**; simulation is advisory.
- Multi-vehicle/occlusion/night/rain benchmark: **not covered**.

## Honest scope statement

Camera features process **uploaded recorded video/images only**. There is no
live RTSP camera, GPS map, weather feed or real traffic-light control.
Detection uses COCO-pretrained YOLO because custom weights and Dataset A are
not available. Camera counts are a separate subsystem from the SADG
normalized traffic index; they never alter the SADG model metrics. The
forecast bridge and signal recommendations are explicitly labelled advisory.
