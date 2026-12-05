# TODO — AI Traffic Monitoring & Congestion Prediction

Status values: DONE / IN PROGRESS / BLOCKED / NOT STARTED / NEEDS VERIFICATION
Updated: 2026-11-14 (after implementation + verification)

## Phase 0 — Audit

| Task | Status | Files | Verification |
|---|---|---|---|
| Read PROJECT_GUIDE + README | DONE | — | full read |
| Inspect frontend/backend/ML structure | DONE | repo | file walk |
| Audit datasets/models | DONE | `traffic_dataset_readable.csv`, `backend/ml/` | metadata + row counts |
| Audit SQLite database | DONE | `backend/traffic.db` | schema + counts |
| Reconcile ML histories | DONE | `docs/ML_PIPELINE_AUDIT.md` | two pipelines documented |
| Run baseline backend tests | DONE | `backend/tests` | 19 passed |
| Run baseline frontend build | DONE | `frontend` | build success |
| Create audit docs | DONE | `docs/*.md` | this set |

## Phase 1 — Vehicle detection

| Task | Status | Files | Verification |
|---|---|---|---|
| Inspect existing detection service | DONE | `services/detection.py` | reviewed, left intact |
| Verify YOLO deps + weights | DONE | `requirements.txt`, `backend/yolov8n.pt` | ultralytics 8.4.118; `lap>=0.5.12`; COCO weights downloaded |
| Pretrained YOLO inference | DONE | `services/vision.py` | real bus image: 1 bus @ 0.8734 |
| car/motorcycle/bus/truck classes | DONE | `services/vision.py` | COCO ids 2/3/5/7 |
| Bounding boxes + confidence in response | DONE | `api/vision.py` | detections + annotated preview |
| Valid/invalid image API tests | DONE | `backend/tests/test_vision_api.py` | 5 passed |

NOTE: Custom weights remain BLOCKED — Dataset A missing. COCO `yolov8n.pt` is the active detector; no custom accuracy is claimed.

## Phase 2 — Video + tracking

| Task | Status | Files | Verification |
|---|---|---|---|
| Video upload + validation | DONE | `api/video.py` | extension/content/range tests |
| Frame extraction | DONE | `services/video_processor.py` | cv2 loop, stride, frame cap |
| YOLO on frames | DONE | `services/video_processor.py` | real 36-frame clip |
| ByteTrack persistent IDs | DONE | `services/video_processor.py` | real clip: bus track_id 3 |
| Track history + lost tracks | DONE | `services/line_counter.py` | age-out unit test |
| Duplicate-count prevention | DONE | `services/line_counter.py` | one crossing per track/side |
| Preview + annotated output video | DONE | `services/video_processor.py` | preview/output endpoints tested |

## Phase 3 — Virtual-line counting

| Task | Status | Files | Verification |
|---|---|---|---|
| Configurable line | DONE | `services/line_counter.py` | position/orientation/lane config |
| Crossing detection | DONE | `services/line_counter.py` | horizontal + vertical unit tests |
| One count per crossing | DONE | `services/line_counter.py` | track state test |
| Direction | DONE | `services/line_counter.py` | four direction values tested |
| Lane assignment | DONE | `services/line_counter.py` | x/y band mapping test |
| Timestamped observations | DONE | `services/video_processor.py` | DB rows |
| Category counts | DONE | `services/video_processor.py` | summary JSON |
| Save to DB | DONE | `models`, `services/video_store.py` | persistence test |

## Phase 4 — Congestion classification

| Task | Status | Files | Verification |
|---|---|---|---|
| Inspect existing quantile logic | DONE | `ml/preprocessing.py`, `services/ml_state.py` | reviewed, untouched |
| Capacity-based LOW/MODERATE/HIGH/SEVERE | DONE | `services/congestion.py` | boundary unit test |
| Transparent ratio + reason | DONE | `services/congestion.py` | response fields |
| Aggregated observations input | DONE | `services/video_processor.py` | per-window counts |
| Display reason | DONE | `frontend/src/pages/VideoAnalysis.jsx` | UI card |

## Phase 5 — Forecasting integration

| Task | Status | Files | Verification |
|---|---|---|---|
| Understand existing forecast API | DONE | `services/prediction.py` | reviewed, untouched |
| Observation aggregation layer | DONE | `services/observation_forecast.py` | window grouping |
| Moving average + short linear trend | DONE | `services/observation_forecast.py` | rising/empty unit tests |
| Honest forecasting method | DONE | `services/observation_forecast.py` | `advisory: true` |
| Compare vs baseline | DONE | `services/observation_forecast.py` | `baseline_next` = last count |
| Document limitations | DONE | `docs/API_DOCUMENTATION.md`, `docs/TESTING_REPORT.md` | explicit |

NOTE: No new trained forecast model is claimed. This is a labelled heuristic bridge for camera counts.

## Phase 6 — DB + backend integration

| Task | Status | Files | Verification |
|---|---|---|---|
| Back up DB before changes | DONE | `data/processed/backups/…115244.bak` | file exists |
| Add ORM tables (additive) | DONE | `models/__init__.py` | `create_all`, 5 new tables |
| Indexes | DONE | `models/__init__.py` | schema check |
| Save video metadata/observations/congestion | DONE | `services/video_store.py` | DB test |
| Pagination + validation | DONE | `api/video.py`, `api/traffic_ext.py` | API tests + bounds |
| Error handling | DONE | all new routers | 400/404/409/422/503 paths |
| Preserve existing rows | DONE | `traffic.db` | 720 / 13 unchanged |

## Phase 7 — Frontend

| Task | Status | Files | Verification |
|---|---|---|---|
| Inspect existing six pages | DONE | `frontend/src/pages` | reviewed |
| Preserve existing pages | DONE | `App.jsx`, `navigation.js` | old routes unchanged |
| Video upload UI | DONE | `pages/VideoAnalysis.jsx` | build |
| Still-image detection + annotated boxes | DONE | `pages/VideoAnalysis.jsx` | preview from API |
| Tracking IDs + class counts | DONE | `pages/VideoAnalysis.jsx` | crossings table |
| Lane observations | DONE | `pages/VideoAnalysis.jsx` | observations table |
| Congestion reason | DONE | `pages/VideoAnalysis.jsx` | card |
| Forecast display | DONE | `pages/VideoAnalysis.jsx` | predictions + history |
| Signal advisory display | DONE | `pages/VideoAnalysis.jsx` | before/after allocation |
| Loading/empty/error states | DONE | page | build |
| Responsive + theme | DONE | existing shell | build |

## Phase 8 — Signal simulation

| Task | Status | Files | Verification |
|---|---|---|---|
| Advisory timing algorithm | DONE | `services/signal_sim.py` | bound/sum unit test |
| Before/after comparison | DONE | `services/signal_sim.py` | equal split vs demand-weighted |
| Explanation | DONE | `services/signal_sim.py` | per-approach text |
| API + UI card | DONE | `api/signal.py`, page | API test + build |
| Persist simulations | DONE | `models/__init__.py`, `api/signal.py` | `saved_ids`, `/latest` test |

## Phase 9 — Testing

| Task | Status | Files | Verification |
|---|---|---|---|
| Existing backend tests | DONE | `backend/tests` | 19 still pass |
| New service/unit tests | DONE | `tests/test_camera_services.py` | 7 pass |
| New vision API tests | DONE | `tests/test_vision_api.py` | 5 pass |
| New video/API persistence tests | DONE | `tests/test_video_api.py` | 5 pass |
| Full backend suite | DONE | `backend/tests` | **36 passed** (12.18 s warm) |
| Frontend build | DONE | `frontend` | success, 2309 modules |
| Real still-image inference | DONE | manual | 1 bus @ 0.8734 |
| Real video E2E (YOLO+ByteTrack) | DONE | manual, temp DB | 36 frames, 1 crossing |
| Production DB writes | DONE | sqlite | new tables exist; old counts unchanged |
| API error cases | DONE | routers | 400/404/422/503 covered |

## Phase 10 — Documentation

| Task | Status | Files |
|---|---|---|
| Project audit | DONE | `docs/PROJECT_AUDIT.md` |
| Current status | DONE | `docs/CURRENT_STATUS.md` |
| DB audit + schema | DONE | `docs/DATABASE_AUDIT.md`, `docs/DATABASE_SCHEMA.md` |
| ML pipeline audit | DONE | `docs/ML_PIPELINE_AUDIT.md` |
| Implementation plan | DONE | `docs/IMPLEMENTATION_PLAN.md` |
| API documentation | DONE | `docs/API_DOCUMENTATION.md` |
| Testing report | DONE | `docs/TESTING_REPORT.md` |
| Demo walkthrough | DONE | `docs/DEMO.md` |
| README update | DONE | `README.md` |

## Final completeness

All non-blocked tasks above are implemented and verified. The project is
demo-ready. The remaining items are **resource-blocked or explicit
non-goals**; they cannot be completed honestly without the missing dataset,
live feed, coordinates/hardware, or a labelled observation/video history.

## Phase 11 — UI/UX audit and enterprise redesign

| Task | Status | Files | Verification |
|---|---|---|---|
| Audit shell, 8 pages, shared components, charts, tables and states | DONE | `frontend/src` | `docs/UI_UX_AUDIT.md` |
| Document why the current UI feels generic/AI-generated | DONE | `docs/UI_UX_AUDIT.md` | hierarchy, copy, components, palette, responsiveness |
| Define enterprise design tokens + typography scale | IN PROGRESS | `frontend/tailwind.config.cjs`, `frontend/src/index.css` | build + visual scan |
| Redesign grouped sidebar + orientation header | NOT STARTED | `frontend/src/layout/*` | route/active-state check |
| Add shared page header + compact toolbar primitives | NOT STARTED | `frontend/src/components/common`, `dashboard` | reuse across all pages |
| Redesign Dashboard command-center hierarchy | NOT STARTED | `frontend/src/pages/Dashboard.jsx` | real API payloads, responsive |
| Redesign Analytics, Map, Prediction, History | NOT STARTED | `frontend/src/pages/*` | filters + real data preserved |
| Redesign Dataset, Model, Video Analysis | NOT STARTED | `frontend/src/pages/*` | reference data + video APIs preserved |
| Fix chart correctness and remove dead chart code | NOT STARTED | `frontend/src/components/charts/*` | hover + build |
| Final responsive/theme/focus/API regression verification | NOT STARTED | whole frontend | build + backend tests |

## Blocked

| Task | Reason |
|---|---|
| Custom YOLO training on Dataset A | Dataset (~4,462 annotated images + XML) not present; cannot claim custom accuracy |
| Live camera/RTSP ingestion | No live feed/credentials supplied |
| Real GPS map | SADG dataset has no sensor coordinates |
| Actual traffic-light control | Out of scope; advisory simulation only |
| 5/15/30-minute ML forecast from camera counts | Requires continuous labelled observation history; only advisory heuristic is honest |
| Multi-vehicle/occlusion/night benchmark | No labelled traffic-video benchmark available |
