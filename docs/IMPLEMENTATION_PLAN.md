# IMPLEMENTATION PLAN — extend, do not replace

Plan date: 2026-11-14

## Guiding decisions

1. Keep both existing ML pipelines untouched and working.
2. Add a separate camera-observation subsystem with its own tables and APIs.
3. Reuse the existing React shell and components; add pages instead of rebuilding.
4. Use pretrained YOLO (`yolov8n.pt` fallback) because custom weights/Dataset A are absent.
5. Persist every result with explicit provenance and never fabricate counts/accuracy.
6. Make all new tables additive (`create_all`), back up the DB first, never drop data.

## Phase mapping

| Phase | Deliverable | Key files |
|---|---|---|
| 0 | Audit docs (this set) | `docs/*.md` |
| 1 | Image detection (multipart + base64), annotated preview | `services/vision.py`, `api/vision.py` |
| 2 | Video upload, frame loop, ByteTrack IDs | `services/video_processor.py`, `api/video.py` |
| 3 | Virtual-line crossing, direction, lane counts | `services/line_counter.py` |
| 4 | Capacity-ratio congestion classifier with reason | `services/congestion.py` |
| 5 | Observation forecast bridge (labelled heuristic) | `services/observation_forecast.py` |
| 6 | Additive ORM tables, indexes, endpoints | `models/__init__.py`, `api/traffic_ext.py`, `api/signal.py` |
| 7 | Video/detection UI page + navigation | `frontend/src/pages/VideoAnalysis.jsx`, `api/videoApi.js` |
| 8 | Signal-timing advisory simulation | `services/signal_sim.py`, `api/signal.py` |
| 9 | Tests + build + end-to-end verification | `backend/tests/*`, docs |
| 10 | Final docs and TODO statuses | `docs/*` |

## New database tables (additive)

- `video_jobs` — upload/job metadata, status, summary JSON.
- `vehicle_crossings` — one row per counted line crossing (track id, class, direction, lane, frame/time).
- `vehicle_observations` — aggregated counts per road/lane/type/direction/window.
- `congestion_records` — classification snapshots with capacity, ratio and reason.
- `signal_simulations` — advisory green/cycle recommendations.

All new tables reference `video_jobs.id` where applicable. Existing tables and records are never modified destructively.

## New API surface (additive)

Vision/video:
- `GET /api/vision/status`
- `POST /api/vision/detect` (multipart image)
- `POST /api/vision/detect/base64`
- `POST /api/v1/traffic/detect/upload` (multipart image, backward-compatible namespace)
- `POST /api/video/upload`
- `GET /api/video/status/{job_id}`
- `GET /api/video/jobs`
- `GET /api/video/{job_id}/result`
- `GET /api/video/{job_id}/crossings`
- `GET /api/video/{job_id}/observations`
- `GET /api/video/{job_id}/preview`
- `GET /api/video/{job_id}/output`
- `POST /api/video/{job_id}/reprocess`
- `DELETE /api/video/{job_id}` (job + files only, never existing logs)

Traffic/forecast:
- `GET /api/traffic/current`
- `GET /api/traffic/history`
- `GET /api/traffic/congestion`
- `GET /api/forecast`
- `GET /api/ml/metrics`

Signal:
- `POST /api/signal/simulate`
- `GET /api/signal/latest`

## Frontend changes

- New route `/video` with nav label "Video Analysis".
- Still-image detection is embedded in the same `/video` page; no separate
  `/detection` route was added.
- API helpers in `frontend/src/api/videoApi.js`.
- Reuse Card/Button/Badge/DataTable/EmptyState and the existing theme.
- All values come from API responses; loading/empty/error states included.

## Verification plan

- Unit tests: line-crossing geometry, congestion classifier, signal timing,
  observation forecast, one-count-per-track.
- API tests: invalid image, invalid video, job not found, invalid form values,
  persistence, signal save/latest, observations, metrics.
- Regression: existing 19 tests must still pass.
- Build: `npm run build` must pass.
- End-to-end: upload a generated synthetic short video, verify job status
  transitions, crossings/observations counts, DB rows, forecast endpoint,
  preview/output and UI build.
- Real-model check: COCO YOLO on a sample image and a synthetic moving-bus
  clip with ByteTrack.

## As-built result

All phases above were implemented and verified: 36 backend tests pass,
frontend build succeeds, real YOLO achieved 1 bus @ 0.8734 on the sample
image, and the real 36-frame video E2E produced one tracked crossing and
persisted observations/congestion/forecast/signal. Remaining gaps are
resource-blocked (Dataset A, live RTSP, GPS, real signal control) and are
listed in `docs/TODO.md`.
