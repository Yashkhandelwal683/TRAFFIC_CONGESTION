# PROJECT AUDIT — AI Traffic Monitoring & Congestion Prediction

Audit date: 2026-11-14
Project root: `/Users/yashkhandelwal/Documents/traffic_congestion`
Method: direct inspection of files, SQLite schema/data, installed Python packages, model metadata, backend tests and a production frontend build.

## 1. Verified repository layout

```
backend/
  app/
    main.py                 FastAPI app + SPA serving
    config.py               pydantic-settings config
    database/__init__.py    SQLAlchemy engine/session/init_db
    models/__init__.py      TrafficLog, PredictionLog
    schemas/__init__.py     Pydantic request/response models
    api/health.py           GET /health
    api/traffic.py          legacy assignment API /api/v1/traffic/*
    api/ml_router.py        real-dataset API /api/ml/*
    services/database.py    CRUD service
    services/detection.py   YOLO wrapper (currently base64 image only)
    services/prediction.py  Metro Interstate RandomForest wrapper
    services/ml_state.py    SADG dataset/model cache + aggregates
  ml/
    preprocessing.py        SADG canonical preprocessing
    train_model.py          SADG training entry point
    predict.py              SADG CLI inference
    model/                  trained pkl + metadata + training report
    traffic_prediction/     legacy Metro model.pkl / model_simple.pkl
  tests/                    19 passing pytest tests
  venv/                     Python 3.14.4 environment
  traffic.db                active SQLite DB (relative to backend CWD)
frontend/
  src/App.jsx               routes for 7 pages (6 documented + Model Info)
  src/pages/                Dashboard, Analytics, Map, Prediction, History, Dataset, Model
  src/api/mlApi.js          fetch layer for /api/ml
  src/hooks/useApi.js       data fetching hook
  src/components/           common, charts, dashboard, tables
  src/layout/               shell + navigation
  src/context/ThemeContext  light/dark theme
  src/utils/                analytics, constants, glossary, insights
  src/data/mockTrafficData.js  present but NOT imported anywhere
  src/guide/chaptersData.js    present but NOT wired to a route in App.jsx
  dist/                     built SPA served by backend
data/
  raw/traffic.csv           Metro Interstate hourly dataset (48,204 rows)
  processed/                empty
scripts/
  train_traffic_model.py    legacy Metro training script
  seed_db.py                idempotent CSV -> traffic_logs seeding
  demo.py                   legacy demo script
traffic_dataset_readable.csv           SADG dataset (75,636 rows x 52 cols)
traffic_dataset_adjacency_readable.csv 36x36 adjacency (43 undirected edges)
traffic+flow+forecasting/             original .mat export + source document
docs/                                  documentation
```

## 2. Confirmed technology stack

Frontend (from `frontend/package.json`):
- React 18.2, react-dom 18.2
- Vite 5.1, @vitejs/plugin-react 4.2
- Tailwind CSS 3.4 (+ PostCSS/autoprefixer)
- react-router-dom 6.30
- recharts 2.12
- lucide-react 0.344
- axios 1.6 (declared; the active API layer uses native `fetch`)

Backend (from `backend/requirements.txt` and live imports):
- Python 3.14.4
- FastAPI 0.111.0, Uvicorn 0.30.1
- SQLAlchemy 2.1.5 (declared `>=2.0.35`)
- Pydantic 2.14.1
- pandas 3.0.6, numpy 2.5.4
- scikit-learn 1.9.1, scipy 1.18.1, joblib 1.6.0
- opencv-python 4.10.0, ultralytics 8.4.118

## 3. Verified working features

| Feature | Evidence |
|---|---|
| SADG dataset loading | 75,636 rows x 52 cols loaded by `ml/preprocessing.py` |
| Trained SADG model | `backend/ml/model/traffic_congestion_model.pkl` (1.4 MB) + metadata |
| ML API | `/api/ml/{info,summary,analytics,history,samples,model-info,predict}` implemented |
| Legacy traffic API | `/api/v1/traffic/*` implemented (detect/log/logs/predict/predictions/congestion/stats) |
| Database | 2 tables, 720 traffic logs, 13 prediction logs |
| SPA serving | `app/main.py` mounts `frontend/dist` at port 8000 |
| Backend tests | `19 passed in 8.71s` |
| Frontend build | `npm run build` succeeds; 2307 modules transformed |
| Theme + responsive shell | light/dark, sidebar/drawer present |

## 4. Gaps found

1. Vehicle detection only accepts a base64 image. No file upload, no annotated preview, no image persistence.
2. No video upload, frame processing, tracking, or virtual-line counting.
3. No tables for video jobs, vehicle observations, crossings, congestion snapshots, or signal simulations.
4. No observation-based congestion classifier with an explicit capacity/ratio reason.
5. No bridge between new video observations and the forecasting layer.
6. No signal-timing advisory simulation.
7. Frontend has no video/detection page; only dataset/history analytics pages.
8. `frontend/src/data/mockTrafficData.js` remains on disk although unused (README claims deleted). Safe to leave, but it must not be imported.
9. `frontend/src/guide/chaptersData.js` exists but is not routed.
10. Custom YOLO weights are absent (`backend/ml/vehicle_detection/` empty). COCO `yolov8n` fallback is required until Dataset A is supplied.
11. `docs/DEMO.md` still describes the older Metro-only flow and references a Vehicle Detection page that is not in the current router.

## 5. Audit conclusion

The analytics/forecasting half of the project is real, tested and working. The computer-vision half is incomplete: detection exists only as a minimal service and video observation storage/UI is missing. The implementation plan therefore extends the existing app instead of replacing it.
