# PROJECT_GUIDE_HINDI.md — TrafficIQ (AI Traffic Monitoring & Congestion Prediction)

> **Bhasha:** Simple Hindi + English mix (Hinglish), taaki beginner bhi samajh sake.  
> **Banaya gaya:** 23 November 2026 ko actual source code padhkar, app chalakar aur APIs test karke.  
> **Project root:** `/Users/yashkhandelwal/Documents/traffic_congestion`  
> **Ye file kahan hai:** project root me, matlab `frontend/` aur `backend/` ke upar wale folder me.  
> **Purani file:** `PROJECT_GUIDE.md` bhi hai, lekin wo purani/outdated hai. Ye nayi file actual current code ke hisaab se hai.

## Is guide me kya-kya hai

1. [Project Overview](#1-project-overview)
2. [Technologies Used](#2-technologies-used)
3. [Complete Folder Structure](#3-complete-folder-structure)
4. [How the Project Works](#4-how-the-project-works)
5. [Frontend Explanation](#5-frontend-explanation)
6. [Backend Explanation](#6-backend-explanation)
7. [Database Explanation](#7-database-explanation)
8. [API Documentation](#8-api-documentation)
9. [Feature-by-Feature Explanation](#9-feature-by-feature-explanation)
10. [Important Code Explanation](#10-important-code-explanation)
11. [Data Flow Diagrams](#11-data-flow-diagrams)
12. [How to Run the Project](#12-how-to-run-the-project)
13. [Troubleshooting](#13-troubleshooting)
14. [Learning Guide](#14-learning-guide)

---

## 1. Project Overview

### Ye project kya hai?

Ye ek **full-stack traffic analysis system** hai, jiska naam UI me **TrafficIQ** hai aur backend me **AI Traffic Monitoring**. Isme teen bade hisse hain:

1. **React frontend** — dashboard, charts, tables, forms aur prediction UI.
2. **FastAPI backend** — APIs, business logic, ML inference, video/image processing.
3. **SQLite database + trained ML model + real dataset** — data store aur prediction.

Is project me do alag data sources hain, aur ye dono ko mix nahi kiya gaya:

| Source | Kya hai | Kya karta hai |
|---|---|---|
| **SADG dataset** | `traffic_dataset_readable.csv` — 75,636 rows, 36 sensors, 15-minute cadence | Historical analytics, congestion levels, trained regression model, prediction playground |
| **Camera subsystem** | User ki uploaded image/video | YOLO se vehicles detect, ByteTrack se track, virtual line se crossing count, congestion advisory, forecast advisory, signal advisory |

> **Bahut zaroori:** SADG ka `traffic_volume` ek **normalized 0–1 traffic index** hai, vehicle count nahi. Camera wala count actual vehicles hai. Dono alag systems hain; UI khud is limitation ko batata hai.

### Main purpose kya hai?

- Traffic ke historical patterns samajhna (kaunsa sensor busy, kaunsa hour peak, congestion distribution).
- Real dataset ke ek window ke liye agle 15-minute traffic index ka prediction dikhana.
- Recorded traffic video me vehicles count karna aur line-crossing se rows banana.
- Counts se congestion level, advisory forecast aur signal-time suggestion nikalna.
- Sab kuch ek browser dashboard me dikhana.

### Ye kis problem ko solve karta hai?

- Manual traffic observation slow aur error-prone hota hai. Ye app data ko automatic aggregate aur visualize karta hai.
- Traffic engineers ko peak hour, high-risk sensors aur historical records jaldi dekhne milte hain.
- Video se vehicle counting aur direction/lane info automatically milti hai.
- Prediction playground se model ke output ko real row ke actual value se compare kiya ja sakta hai.

### Kaun use kar sakta hai?

- Final-year college project ya viva ke liye student.
- Traffic data analyst ya researcher jo SADG dataset explore karna chahe.
- Demo dene wala developer jo full-stack + ML + computer vision ka end-to-end flow dikhana chahe.

### Honest scope (jo nahi hai)

- Koi **live GPS feed** nahi hai. Map schematic 6x6 grid hai, real coordinates dataset me nahi hain.
- Koi **live camera/RTSP stream** nahi hai. Sirf uploaded recorded image/video handle hoti hai.
- Koi **real traffic signal control** nahi hai. `/api/signal/simulate` sirf advisory simulation hai.
- Koi **login/auth** nahi hai. Poora app single-user, open API hai.
- Weather/holiday features SADG model me nahi hain.

### App chalane ke baad verification jo kiya gaya

Is guide banate waqt ye commands chalayi gayin:

```bash
cd backend && ./venv/bin/python -m pytest tests -q -p no:warnings
# 36 passed in 12.75s

cd .. && npm run build
# vite build: 2312 modules transformed, built in ~6.95s
```

Aur live URLs check kiye gaye:

| Check | Result |
|---|---|
| `GET http://localhost:8000/health` | `200`, `database: connected` |
| `GET http://localhost:8000/` | React SPA HTML |
| `GET http://localhost:8000/docs` | Swagger UI |
| `GET /api/ml/summary?split=test` | `200`, `rows: 30240` |
| `GET /api/ml/analytics?split=test` | `200` |
| `POST /api/ml/predict` | `200`, prediction mila |
| `GET /api/vision/status` | `200`, YOLO status mila |
| `GET /api/video/jobs` | `200`, empty list |
| `http://localhost:5173/` aur `/analytics` | Vite dev server se SPA load |
| `http://localhost:5173/api/ml/summary?split=test` | Proxy se backend data |

Ek real YOLO inference bhi test kiya gaya: `POST /api/vision/detect/base64` ne `200` diya, model load hua, preview aur counts wala JSON mila. Test image synthetic rectangles thi, isliye detections `0` the — ye expected hai.

---

## 2. Technologies Used

### Frontend

| Technology | Kya karti hai | Is project me kyun hai |
|---|---|---|
| **React 18** | Component-based UI banata hai | Har page (Dashboard, Analytics, Video etc.) ek React component hai |
| **Vite 5** | Fast dev server aur production build | `npm run dev` se 5173 par server, `npm run build` se `frontend/dist` banta hai |
| **React Router DOM 6** | Client-side routing | `/`, `/analytics`, `/map`, `/prediction`, `/history`, `/dataset`, `/video`, `/model` routes |
| **Tailwind CSS 3** | Utility classes se styling | `index.css`, `tailwind.config.cjs`; dark mode `class` based hai |
| **Recharts** | Area, bar, pie charts | Dashboard, Analytics, Map, Video pages me charts |
| **Lucide React** | Icons | Sidebar, header, buttons me icons |
| **Native `fetch`** | Backend se HTTP calls | `src/api/mlApi.js` aur `src/api/videoApi.js`. `axios` package hai par use nahi hota |
| **React.lazy + Suspense** | Code splitting | Har page alag chunk me load hota hai |
| **localStorage** | Theme save karta hai | Key: `traffic-theme` |

### Backend

| Technology | Kya karti hai | Is project me kyun hai |
|---|---|---|
| **FastAPI 0.111** | REST API framework | Saare endpoints, automatic Swagger `/docs`, validation |
| **Uvicorn 0.30** | ASGI server | `app.main:app` ko port 8000 par chalata hai |
| **Pydantic v2** | Request/response validation | `app/schemas/__init__.py` aur route-local models |
| **pydantic-settings** | Env/config load | `app/config.py` me `Settings` class |
| **SQLAlchemy 2** | ORM | SQLite tables, queries, sessions |
| **SQLite** | File-based DB | `backend/traffic.db`; alag DB server ki zarurat nahi |
| **python-multipart** | File upload | `/api/video/upload`, `/api/vision/detect` |
| **Ultralytics YOLOv8n** | Object detection | Image/video me car, motorcycle, bus, truck detect |
| **PyTorch (torch 2.14.1)** | YOLO ka backend | Isko repair kiya gaya (neeche troubleshooting dekho) |
| **ByteTrack (`lap`)** | Multi-object tracking | Video me same vehicle ko track id milta hai |
| **OpenCV** | Image/video decode, annotate, write | Frames padhna, boxes banana, MP4 output banana |
| **pandas / numpy** | Dataset load aur aggregate | SADG CSV 75k rows process karna |
| **scikit-learn / joblib** | ML model aur persisted artifact | HistGradientBoosting model load + predict |
| **pytest / httpx** | Tests | `backend/tests/` me 36 tests |

### Database

- SQLite file: `backend/traffic.db`.
- 7 tables: `traffic_logs`, `prediction_logs`, `video_jobs`, `vehicle_crossings`, `vehicle_observations`, `congestion_records`, `signal_simulations`.
- Table detail section 7 me hai.

### APIs

- Style: REST over HTTP, JSON responses.
- Upload APIs: `multipart/form-data`.
- Docs: `/docs` (Swagger), `/redoc`, `/openapi.json`.
- Frontend dev me `/api` aur `/health` Vite proxy se backend par jaate hain (`frontend/vite.config.js:19-28`).
- Production/single-port me backend khud `frontend/dist` serve karta hai (`backend/app/main.py:46-62`).

### Libraries aur tools

| Tool | Kaam |
|---|---|
| `pip` + `backend/venv` | Python dependencies alag environment me |
| `npm` | Root aur frontend ke Node packages |
| `pytest` | Backend test suite |
| `Mermaid` | Is guide me diagrams (GitHub/GitLab render karte hain) |
| `.env.example` | Config template |
| `docs/` folder | API, schema, audit, testing reports |

---

## 3. Complete Folder Structure

Ye actual structure hai (node_modules, venv, dist ke andar wale files chhod kar):

```text
traffic_congestion/
├── package.json                       # root npm scripts (dev/start/build/install:all)
├── package-lock.json
├── .env.example                       # environment variables template
├── .gitignore
├── README.md                          # short project overview
├── PROJECT_GUIDE.md                   # purana guide (outdated)
├── PROJECT_GUIDE_HINDI.md             # ye nayi detailed Hinglish guide
├── backend.log                        # root se chalaye gaye backend ka log
├── traffic_dataset_readable.csv       # SADG main dataset (75,636 x 52)
├── traffic_dataset_adjacency_readable.csv
├── traffic_dataset_readable.xlsx
├── traffic+flow+forecasting/
│   ├── Traffic Flow Prediction Dataset.docx
│   └── traffic_dataset.mat
├── data/
│   ├── raw/traffic.csv                # Metro interstate dataset (legacy + seed scripts)
│   ├── uploads/                       # uploaded videos (runtime)
│   └── processed/
│       ├── videos/                    # annotated MP4 output (runtime)
│       ├── previews/                  # preview JPEG (runtime)
│       └── backups/                   # DB backup
├── scripts/
│   ├── demo.py                        # API read-only demo client
│   ├── seed_db.py                     # traffic_logs me 720 hourly rows seed karta hai
│   └── train_traffic_model.py         # legacy RandomForest model training
├── notebooks/                         # exploration notebooks
├── docs/
│   ├── API_DOCUMENTATION.md
│   ├── CURRENT_STATUS.md
│   ├── DATABASE_AUDIT.md
│   ├── DATABASE_SCHEMA.md
│   ├── DEMO.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── ML_PIPELINE_AUDIT.md
│   ├── PROJECT_AUDIT.md
│   ├── TESTING_REPORT.md
│   ├── TODO.md
│   └── UI_UX_AUDIT.md
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── api/
│   │   │   ├── health.py
│   │   │   ├── traffic.py
│   │   │   ├── ml_router.py
│   │   │   ├── vision.py
│   │   │   ├── video.py
│   │   │   ├── traffic_ext.py
│   │   │   └── signal.py
│   │   ├── database/__init__.py
│   │   ├── models/__init__.py
│   │   ├── schemas/__init__.py
│   │   └── services/
│   │       ├── congestion.py
│   │       ├── database.py
│   │       ├── detection.py
│   │       ├── line_counter.py
│   │       ├── ml_state.py
│   │       ├── observation_forecast.py
│   │       ├── prediction.py
│   │       ├── signal_sim.py
│   │       ├── video_processor.py
│   │       ├── video_store.py
│   │       └── vision.py
│   ├── ml/
│   │   ├── preprocessing.py
│   │   ├── train_model.py
│   │   ├── predict.py
│   │   ├── model/
│   │   │   ├── traffic_congestion_model.pkl
│   │   │   ├── metadata.json
│   │   │   └── training_report.json
│   │   └── traffic_prediction/
│   │       ├── model.pkl
│   │       └── model_simple.pkl
│   ├── tests/
│   │   ├── conftest.py
│   │   ├── test_api.py
│   │   ├── test_camera_services.py
│   │   ├── test_prediction_service.py
│   │   ├── test_video_api.py
│   │   └── test_vision_api.py
│   ├── requirements.txt
│   ├── traffic.db
│   ├── yolov8n.pt
│   ├── backend.log
│   └── venv/                          # Python virtual environment (generated)
└── frontend/
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── vite.config.js
    ├── tailwind.config.cjs
    ├── postcss.config.cjs
    ├── frontend.log
    ├── public/favicon.svg
    ├── dist/                          # production build (backend yahin serve karta hai)
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css
        ├── api/
        │   ├── mlApi.js
        │   └── videoApi.js
        ├── context/ThemeContext.jsx
        ├── hooks/useApi.js
        ├── layout/
        │   ├── AppLayout.jsx
        │   ├── Header.jsx
        │   ├── Sidebar.jsx
        │   └── navigation.js
        ├── pages/
        │   ├── Dashboard.jsx
        │   ├── TrafficAnalytics.jsx
        │   ├── TrafficMap.jsx
        │   ├── CongestionPrediction.jsx
        │   ├── HistoricalData.jsx
        │   ├── DatasetOverview.jsx
        │   ├── VideoAnalysis.jsx
        │   └── ModelInfo.jsx
        ├── components/
        │   ├── common/                # Badge, Button, Card, Notice, ErrorBoundary...
        │   ├── dashboard/             # FilterBar, InsightSection, StatCard...
        │   ├── charts/                # AreaTrendChart, BarSeriesChart, ChartCard...
        │   └── tables/DataTable.jsx
        ├── utils/
        │   ├── analytics.js
        │   ├── constants.js
        │   ├── glossary.js
        │   └── insights.js
        ├── data/mockTrafficData.js    # empty placeholder file
        └── guide/chaptersData.js      # guide data (currently kisi page me import nahi)
```

### Root files ka matlab

| File/Folder | Kya hai | Kaam / kahan use hota hai |
|---|---|---|
| `package.json` | Root npm scripts | `npm run dev` backend start karta hai, `npm run build` frontend build, `npm run start` backend without reload |
| `.env.example` | Config template | Backend settings aur frontend ke liye example. Copy karke `.env` banaya ja sakta hai |
| `README.md` | Short overview | Project status, dataset, endpoints, run commands |
| `PROJECT_GUIDE.md` | Purana guide | 2023-10 wale notes; ab partially outdated |
| `PROJECT_GUIDE_HINDI.md` | Ye guide | Beginner aur viva ke liye complete Hinglish explanation |
| `traffic_dataset_readable.csv` | SADG dataset | `/api/ml/*` sab isi se aate hain (`ml_state.py` load karta hai) |
| `traffic_dataset_adjacency_readable.csv` | 36x36 adjacency matrix | Dataset page me graph edges dikhane ke liye; model me use nahi hota |
| `data/raw/traffic.csv` | Metro interstate dataset | Legacy `/api/v1/traffic/*` prediction model aur `seed_db.py` isse related hain |
| `scripts/seed_db.py` | DB seeder | `traffic.csv` ke last 30 din ke 720 hourly rows `traffic_logs` me daalta hai |
| `scripts/demo.py` | CLI demo | Backend ke legacy APIs sequentially call karke output print karta hai |
| `scripts/train_traffic_model.py` | Legacy trainer | RandomForest model banata hai jo `ml/traffic_prediction/model.pkl` me jata hai |
| `docs/` | Extra reports | API docs, DB schema, audits, testing report |
| `backend.log` / `frontend.log` | Runtime logs | Start karne par uvicorn/Vite logs yahin append hote hain |

### Backend files ka matlab

| File | Kya hai | Kahan use hota hai |
|---|---|---|
| `app/main.py` | FastAPI app factory | Server start, CORS, routers, SPA serving |
| `app/config.py` | Settings | DB URL, CORS, model paths, upload dirs, YOLO settings |
| `app/database/__init__.py` | Engine, SessionLocal, init_db, get_db | Har DB-using route yahin se session leta hai |
| `app/models/__init__.py` | 7 SQLAlchemy tables | Table structure define karta hai |
| `app/schemas/__init__.py` | Pydantic models | Legacy traffic API request/response validation |
| `app/api/health.py` | `/health` | DB connectivity check |
| `app/api/traffic.py` | Legacy `/api/v1/traffic/*` | detect, log, predict, stats |
| `app/api/ml_router.py` | `/api/ml/*` | SADG info, summary, analytics, history, samples, predict |
| `app/api/vision.py` | `/api/vision/*` + legacy upload | Image detection |
| `app/api/video.py` | `/api/video/*` | Video upload, jobs, result, crossings, files, delete |
| `app/api/traffic_ext.py` | `/api/traffic/*`, `/api/forecast`, `/api/ml/metrics` | Camera observations se derived views |
| `app/api/signal.py` | `/api/signal/*` | Advisory green-time simulation |
| `app/services/ml_state.py` | Dataset + model cache | SADG aggregation aur prediction ka brain |
| `app/services/vision.py` | YOLO + ByteTrack wrappers | Detection, tracking, annotation |
| `app/services/video_processor.py` | Background video job | Frames process karke DB me results save karta hai |
| `app/services/line_counter.py` | Virtual line logic | Crossing count, direction, lane assign |
| `app/services/congestion.py` | Capacity ratio classifier | LOW/MODERATE/HIGH/SEVERE decide karta hai |
| `app/services/observation_forecast.py` | Advisory forecast | Weighted average + trend |
| `app/services/signal_sim.py` | Signal allocator | Demand ke hisaab se green seconds |
| `app/services/database.py` | Legacy CRUD | traffic_logs aur prediction_logs ke liye |
| `app/services/detection.py` | Legacy base64 YOLO detect | `/api/v1/traffic/detect` |
| `app/services/prediction.py` | Legacy sklearn prediction | `/api/v1/traffic/predict` |
| `app/services/video_store.py` | Serializers + safe delete | Job/crossing/observation rows ko JSON banata hai |
| `ml/preprocessing.py` | Canonical SADG loader | Dataset path, features, thresholds |
| `ml/train_model.py` | SADG model training | `ml/model/*.pkl`, metadata, report banata hai |
| `ml/predict.py` | CLI prediction | Terminal se single row predict karna |
| `ml/model/` | Trained artifacts | Frontend metrics yahin se aati hain |
| `ml/traffic_prediction/` | Legacy model bundle | `/api/v1/traffic/predict` isi ka use karta hai |
| `tests/` | 36 tests | API, services, camera, video, vision verify |

### Frontend files ka matlab

| File/Folder | Kya hai | Kahan use hota hai |
|---|---|---|
| `index.html` | HTML shell + theme boot script | React mount se pehle dark/light class apply karta hai |
| `src/main.jsx` | React entry | `createRoot` se `<App />` render |
| `src/App.jsx` | Providers + routes | Theme, Router, ErrorBoundary, lazy pages, 404 |
| `src/index.css` | Tailwind + custom classes | `.card`, `.btn-primary`, `.input`, `.skeleton` etc. |
| `src/layout/AppLayout.jsx` | Overall shell | Sidebar, header, mobile drawer, footer, Suspense |
| `src/layout/Header.jsx` | Breadcrumb + title + theme toggle | Har page ke upar |
| `src/layout/Sidebar.jsx` | Navigation + data/model panel | `getMlInfo()` call karke rows/sensors dikhata hai |
| `src/layout/navigation.js` | Nav groups | Operations, Evidence, Platform |
| `src/api/mlApi.js` | SADG API client | `fetch` wrappers for `/api/ml/*` |
| `src/api/videoApi.js` | Camera API client | vision, video, traffic, forecast, signal wrappers |
| `src/hooks/useApi.js` | Data-fetching hook | Loading/error/data/refetch state har page me |
| `src/context/ThemeContext.jsx` | Theme state | Dark/light toggle, localStorage persistence |
| `src/pages/*.jsx` | 8 pages | UI aur page-level state |
| `src/components/common/` | Reusable UI | Badge, Button, Card, Notice, DataTable helpers etc. |
| `src/components/dashboard/` | Dashboard widgets | KPI cards, filter bar, insights |
| `src/components/charts/` | Chart wrappers | Recharts area/bar/pie + tooltips |
| `src/components/tables/DataTable.jsx` | Generic table | Sorting, pagination, expandable rows |
| `src/utils/analytics.js` | Formatters + sorting | en-IN number format, index format, hour labels |
| `src/utils/constants.js` | Congestion metadata | Colors, labels, P25/P60/P85 definitions |
| `src/utils/insights.js` | Data-based insights | Dashboard/Analytics me "insights" cards banata hai |
| `src/utils/glossary.js` | Term meanings | `KeyTerm` tooltips |
| `src/guide/chaptersData.js` | Chapters + viva Q&A data | File exist hai par abhi kisi route me import nahi |
| `src/data/mockTrafficData.js` | Empty file | Placeholder; app me mock data nahi hai |
| `frontend/dist/` | Build output | Backend isko port 8000 par serve karta hai |

---

## 4. How the Project Works

### 4.1 Do tarike hain app chalane ke

**Tarika A — One port (recommended for demo):**

```bash
npm run build     # frontend/dist banayega
npm run dev       # backend 8000 par chalega aur dist bhi serve karega
# ya: npm run start  (without auto-reload)
```

Browser me `http://localhost:8000` kholo. Wahan React app aur API dono milte hain. `backend/app/main.py:46-62` me `/assets` mount aur catch-all `GET /{full_path:path}` hai, jo unknown browser paths ko `index.html` bhejta hai (SPA fallback).

**Tarika B — Two ports (frontend development):**

```bash
# Terminal 1
cd backend && ./venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000

# Terminal 2
cd frontend && npm run dev -- --host 0.0.0.0 --port 5173
```

Browser `http://localhost:5173` par chalega. `frontend/vite.config.js:17-29` ke according `/api` aur `/health` requests proxy karke `http://localhost:8000` par jaati hain.

### 4.2 Page open karne par kya hota hai? (step by step)

1. Browser `http://localhost:8000/` ya `http://localhost:5173/` request karta hai.
2. Backend (one-port mode) `frontend/dist/index.html` return karta hai. Two-port mode me Vite HTML deta hai.
3. `index.html` me inline script pehle localStorage `traffic-theme` dekhta hai aur `<html>` me `dark` class laga deta hai. Isse theme flash nahi hota (`frontend/index.html:13-23`).
4. `/src/main.jsx` load hota hai. Wo `index.css` import karta hai aur `<App />` render karta hai.
5. `App.jsx:37-59` me provider order hai: `ThemeProvider → BrowserRouter → ErrorBoundary → Routes`.
6. Har page `React.lazy` se load hota hai (`App.jsx:9-16`). Suspense fallback `AppLayout.jsx:57-59` me `PageLoader` hai.
7. `AppLayout` sidebar/header/footer lagata hai. Route badalne par sidebar band hoti hai aur scroll top par jata hai (`AppLayout.jsx:11-14`).
8. Page mount hote hi `useApi(...)` call hota hai. Ye hook loading=true rakhta hai aur fetcher chala deta hai (`useApi.js:11-30`).
9. Fetcher `mlApi.js` ya `videoApi.js` ka function hai. Ye relative URL (`/api/ml/...`) call karta hai.
10. Backend uvicorn request ko FastAPI app deta hai. CORS middleware chalati hai (`main.py:27-33`).
11. FastAPI path ke hisaab se sahi router aur handler dhundhta hai (jaise `/api/ml/summary` → `ml_router.py:34`).
12. Handler DB session ya service call karta hai. SADG calls `ml_state` se CSV/model cache use karte hain; camera calls database aur YOLO services use karte hain.
13. Response JSON aata hai. `useApi` usse `data` state me rakhta hai aur `loading=false` karta hai.
14. React dobara render hota hai. KPI cards, Recharts charts aur tables naye data se update hote hain.
15. Koi error aaye to `Notice` component error message aur Retry button dikhata hai. Retry `refetch()` se nonce badal deta hai (`useApi.js:32`), jisse effect dobara chalta hai.

### 4.3 User button click kare to kya hota hai? (Prediction example)

1. User `/prediction` page par aata hai.
2. Page pehle `getMlInfo()`, `getMlModelInfo()` aur `getMlSamples()` call karta hai (`CongestionPrediction.jsx:33-44`).
3. User partition, sensor aur sequence window select karta hai. Advanced section me 10 lag values (`feature_0..feature_9`) override kar sakta hai (`CongestionPrediction.jsx:175-223`).
4. **Run Prediction** dabane par `runPrediction()` POST bhejti hai (`CongestionPrediction.jsx:72-89`):
   - URL: `/api/ml/predict`
   - Body: `{ location_id, split, sample_index, overrides }`
5. Backend `ml_router.py:80` `PredictBody` se validation karta hai. Galat feature ya 0–1 se bahar value → `422`.
6. `ml_state.predict(...)` real row nikalta hai, overrides apply karta hai, persisted sklearn pipeline se predict karta hai (`ml_state.py:491`).
7. Response me `prediction.volume`, `congestion_level`, `label`, `actual`, `lags_used`, `model` aata hai.
8. Frontend `setResult(response)` karta hai. UI predicted vs actual index, badge, gap aur lag table update karta hai (`CongestionPrediction.jsx:310-448`).
9. Validation error me `setError(...)` hota hai aur `Notice` friendly message dikhata hai.

### 4.4 Video upload ka flow

1. `/video` page par user file aur options bharta hai (`VideoAnalysis.jsx:279-385`).
2. `uploadVideo(file, options)` multipart FormData bhejta hai (`videoApi.js:46-58`).
3. Backend `video.py:50` file extension aur size check karta hai, `video_jobs` me `queued` row banata hai, file `data/uploads` me save karta hai aur `process_video_job(job.id)` background task schedule karta hai (`video.py:127`).
4. User ko turant job object mil jata hai. Frontend job list aur selected job dikhata hai.
5. Jabb tak job `queued`/`processing` hai, UI har 2.5 second me status check karta hai (`VideoAnalysis.jsx:143-159`).
6. Processor alag DB session me frames padhta hai, YOLO+ByteTrack se track banata hai, virtual line cross counts likhta hai, har interval me observations aur congestion rows banata hai (`video_processor.py:42-304`).
7. Job `completed` hone par frontend `/api/video/{id}/result` mangata hai. Ek hi response me job, crossings, observations, congestion, forecast aur signal milte hain (`video.py:157`).
8. Preview image `<img src="/api/video/{id}/preview?v=...">` se dikhti hai; annotated MP4 link `job.output_url` se khul ta hai.

### 4.5 Still image detection ka flow

1. User `/video` page ke niche image select karta hai aur confidence set karta hai.
2. `detectImage(file, confidence)` multipart POST `/api/vision/detect` bhejta hai (`videoApi.js:39-44`).
3. `vision.py:36` file type `image/` check karta hai, bytes `vision.detect_image_bytes` ko deta hai.
4. YOLO model boxes nikalta hai, `annotate_frame` preview JPEG banata hai, counts aur detections JSON me aate hain (`vision.py:167-189`).
5. Frontend preview image, class counts aur detection table update karta hai (`VideoAnalysis.jsx:786-874`).

---

## 5. Frontend Explanation

### 5.1 Pages aur routing

Sab pages `src/pages/` me hain aur `App.jsx:42-53` me routes define hain:

| Route | Page file | Sidebar label | Kya dikhata hai |
|---|---|---|---|
| `/` | `Dashboard.jsx` | Overview | Network KPIs, trend/pie/hour charts, top sensors, latest windows, insights |
| `/analytics` | `TrafficAnalytics.jsx` | Analytics | Location filter ke saath deeper analytics, peak hours, lag correlation |
| `/map` | `TrafficMap.jsx` | Network Map | 36 sensors ka schematic 6x6 grid, status colors, selected sensor trend |
| `/prediction` | `CongestionPrediction.jsx` | Prediction | Real window chuno, lag override karo, predict karo, actual se compare |
| `/history` | `HistoricalData.jsx` | Records | Server-side search/filter/sort/pagination wali records table |
| `/dataset` | `DatasetOverview.jsx` | Dataset | Dataset identity, feature dictionary, thresholds, adjacency matrix |
| `/video` | `VideoAnalysis.jsx` | Video Analysis | Image detection + video upload/jobs/results/forecast/signal |
| `/model` | `ModelInfo.jsx` | Model | Model card, metrics, candidate algorithms, methodology |
| `*` | `App.jsx:18-35` inline `NotFound` | — | Page not found + Back to overview |

Navigation groups `layout/navigation.js:12-85` me hain: **Operations**, **Evidence**, **Platform**.

### 5.2 Components

| Group | Files | Kaam |
|---|---|---|
| `components/common/` | `Badge`, `Button`, `Card`, `Collapsible`, `EmptyState`, `ErrorBoundary`, `FormField`, `KeyTerm`, `Notice`, `PageHeader`, `PageLoader`, `SegmentedControl`, `Skeleton` | Chhoti reusable UI building blocks |
| `components/dashboard/` | `FilterBar`, `InsightSection`, `RichKpiCard`, `StatCard` | Filters, KPI cards, insight cards |
| `components/charts/` | `ChartCard`, `ChartTooltip`, `TrafficCharts` | Recharts wrappers; chart note disclosures |
| `components/tables/DataTable.jsx` | Single file | Client-side sort, page-size selector, pagination, expandable rows |

### 5.3 State management

Koi Redux ya React Query nahi hai. Teen tarah ka state hai:

| State | File | Detail |
|---|---|---|
| **Server data** | `hooks/useApi.js` | `data`, `error`, `loading`, `nonce`; stale responses ignore karne ke liye `active` flag |
| **Theme** | `context/ThemeContext.jsx` | `theme`, `isDark`, `setTheme`, `toggleTheme`; localStorage key `traffic-theme` |
| **Local form/filter state** | Har page | `split`, `locationId`, `page`, `search`, upload options, prediction result etc. |

`useApi` ka `fetcherRef` hamesha latest fetcher pakadta hai. Dependency array `[...deps, nonce]` hoti hai, isliye filter badla ya Retry dabaya to effect dobara chal ta hai. Cleanup me `active=false` set hota hai taaki purana response naya data overwrite na kare.

### 5.4 Forms

| Form | File | Kya bhejta hai |
|---|---|---|
| Split filter (Test/Train/All) | Dashboard, Analytics, Map, History | Query param `split` |
| Location filter | Analytics, Map, History, Prediction | Query param `location_id` |
| Search + level chips + sorting | `HistoricalData.jsx` | `/api/ml/history` query params; search 350 ms debounce |
| Prediction playground | `CongestionPrediction.jsx` | POST `/api/ml/predict` with `location_id`, `split`, `sample_index`, `overrides` |
| Video upload | `VideoAnalysis.jsx` | POST `/api/video/upload` multipart with file + road/lane/line/capacity options |
| Image detection | `VideoAnalysis.jsx` | POST `/api/vision/detect` multipart with `file`, `confidence` |
| Theme toggle | `Header.jsx` | Context `toggleTheme()` |

### 5.5 API calls (frontend se backend)

`src/api/mlApi.js` — har function kya call karta hai:

| Function | Endpoint |
|---|---|
| `getMlInfo(force)` | `GET /api/ml/info` |
| `getMlSummary(split)` | `GET /api/ml/summary?split=...` |
| `getMlAnalytics({split, locationId})` | `GET /api/ml/analytics?split=...&location_id=...` |
| `getMlHistory({split, order, sort, limit, offset, locationId, level, search})` | `GET /api/ml/history?...` |
| `getMlSamples({locationId, split, limit, offset})` | `GET /api/ml/samples?...` |
| `getMlModelInfo()` | `GET /api/ml/model-info` |
| `predictFromSample(payload)` | `POST /api/ml/predict` |

`src/api/videoApi.js`:

| Function | Endpoint |
|---|---|
| `getVisionStatus()` | `GET /api/vision/status` |
| `detectImage(file, confidence)` | `POST /api/vision/detect` |
| `uploadVideo(file, options)` | `POST /api/video/upload` |
| `listVideoJobs(...)` | `GET /api/video/jobs?...` |
| `getVideoJob(jobId)` | `GET /api/video/status/{jobId}` |
| `getVideoResult(jobId)` | `GET /api/video/{jobId}/result` |
| `reprocessVideo(jobId)` | `POST /api/video/{jobId}/reprocess` |
| `deleteVideo(jobId)` | `DELETE /api/video/{jobId}` |
| `previewUrl(jobId)` | `GET /api/video/{jobId}/preview` |
| `getTrafficCurrent`, `getObservationForecast`, `simulateSignal`, `outputUrl` | Defined hain par UI me abhi use nahi hote |

> Network fail hone par error messages bhi real hain: mlApi me "Traffic ML backend is unreachable..." aur videoApi me "Camera backend is unreachable...".

### 5.6 UI updates aur error handling

- Loading state me page-specific skeleton ya `PageLoader` dikhta hai.
- Error state me `Notice` component message aur Retry deta hai.
- Dashboard explicitly batata hai ki wo synthetic data par nahi girta (`Dashboard.jsx:90-109`).
- Theme toggle `<html>` me `dark` class badalta hai aur CSS variables se poora UI recolour hota hai.
- Sidebar mobile par drawer ban jati hai; Escape ya overlay click se band hoti hai.

### 5.7 Authentication

**Koi authentication nahi hai.** Na login page, na token, na cookie/session, na protected routes. Dono API files me Authorization header nahi hai. LocalStorage ka sirf ek use hai: theme.

---

## 6. Backend Explanation

### 6.1 Server kaise start hota hai?

Command:

```bash
cd backend
./venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Root se: `npm run start` (without reload) ya `npm run dev` (with `--reload`).

`app/main.py` me:

- `lifespan` (`main.py:13-18`): startup par `init_db()` chalata hai aur `data/uploads`, `data/processed/videos`, `data/processed/previews` folders bana deta hai.
- `FastAPI(...)` (`main.py:20-25`): title `AI Traffic Monitoring`, version `1.0.0`, debug default `true`.
- CORS middleware (`main.py:27-33`): origins `http://localhost:5173`, `http://localhost:3000`; sab methods/headers allow.
- Routers (`main.py:35-44`): 10 routers include hote hain.
- Static SPA (`main.py:46-62`): `frontend/dist` exist karne par `/assets` mount aur catch-all route active.

### 6.2 Routes kya hain?

Alag alag router files me hain:

| Router file | Prefix | Kaam |
|---|---|---|
| `health.py` | none | `/health` |
| `traffic.py` | `/api/v1/traffic` | Legacy detection/log/predict/stats |
| `ml_router.py` | `/api/ml` | SADG ML APIs |
| `vision.py` | `/api/vision` + legacy `/api/v1/traffic/detect/upload` | Still image detection |
| `video.py` | `/api/video` | Video jobs aur files |
| `traffic_ext.py` | `/api/traffic`, `/api/forecast`, `/api/ml/metrics` | Camera-derived views |
| `signal.py` | `/api/signal` | Advisory simulation |

Sabki detailed list section 8 me hai.

### 6.3 Controllers kya karte hain?

Is project me alag `controllers/` folder nahi hai. **Router functions hi controller ki tarah hain** — jaise `ml_router.py:34` wala `get_summary()` ya `video.py:50` wala `upload_video()`. Ye:

1. Request validation karte hain (Pydantic/Query/Form).
2. DB session lete hain (`Depends(get_db)`) ya service call karte hain.
3. Error codes decide karte hain (400, 404, 409, 413, 422, 503).
4. JSON/Dict/FileResponse return karte hain.

### 6.4 Middleware kya hai?

- **CORSMiddleware** — browser cross-origin requests allow karta hai (dev me 5173 se 8000 par call).
- **Lifespan** — startup setup; technically middleware nahi hai par request handling se pehle chal ta hai.
- **`get_db()` dependency** — har request ke liye SQLAlchemy session banata hai aur `finally` me close karta hai (`database/__init__.py:9-14`).
- Koi custom auth/auth middleware nahi hai.

### 6.5 Services kya hain?

Services me actual logic hai; routers sirf unhe call karte hain:

| Service | Kaam |
|---|---|
| `ml_state.py` | 23 MB SADG CSV lazy load, model load, aggregates, history, samples, predict |
| `prediction.py` | Legacy multi-step prediction plus naive fallback |
| `vision.py` | YOLO load, COCO vehicle classes, ByteTrack, annotated preview |
| `detection.py` | Legacy base64 detection with custom classmap + fallback YOLO |
| `line_counter.py` | Virtual line crossing logic, direction, lane |
| `congestion.py` | Capacity ratio se LOW/MODERATE/HIGH/SEVERE |
| `observation_forecast.py` | Weighted moving average + linear trend (advisory) |
| `signal_sim.py` | Green-time allocation (advisory) |
| `video_processor.py` | Background video job, DB writes, output files |
| `video_store.py` | Serializers aur safe file delete |
| `database.py` | Legacy CRUD helpers |

### 6.6 Authentication kaise kaam karti hai?

Nahi karti. Ye deliberately single-user demo/research app hai. Sab APIs open hain. Agar production me chalana ho to auth, rate limiting aur `DEBUG=false` alag se add karne padenge.

### 6.7 API processing example (GET /api/ml/summary?split=test)

1. `ml_router.py:34` handler milta hai.
2. `split` query validate hota hai (`all|train|test`, default `test`).
3. `ml_state.summary(split)` call hota hai.
4. `ensure_loaded()` pehli baar CSV + metadata + model + adjacency load karta hai aur module-level `CACHE` me rakhta hai (`ml_state.py:36,205`).
5. DataFrame filter hota hai, rows/avg/min/max/std/distribution/location_status nikalte hain (`ml_state.py:276`).
6. Python dict return hota hai; FastAPI use JSON me badal deta hai.

---

## 7. Database Explanation

### 7.1 Database kaun sa hai aur connection kaise hota hai?

- SQLite, file: `backend/traffic.db`.
- Engine `database/__init__.py:5` me banta hai: `create_engine(settings.database_url, connect_args={"check_same_thread": False})`.
- Default URL `settings.database_url = "sqlite:///./traffic.db"` hai (`config.py:16`). **Relative path CWD par depend karta hai** — server `backend/` se chalana chahiye, tabhi `backend/traffic.db` milega.
- `SessionLocal` session factory hai (`database/__init__.py:6`).
- `Base = declarative_base()` aur `init_db()` `Base.metadata.create_all()` chalati hai (`database/__init__.py:7,16-18`).
- Koi Alembic migration nahi hai; `alembic` package requirements me hai par unused hai.

### 7.2 Models/schema — kaun si table me kya?

Sab tables `app/models/__init__.py` me hain.

| Table | Important columns | Kya store hota hai |
|---|---|---|
| `traffic_logs` | `id`, `timestamp`, `junction`, `vehicle_count`, `congestion_level`, `source`, `extra_data` | Legacy/manual/CSV traffic observations. Verification ke waqt 720 rows the |
| `prediction_logs` | `id`, `timestamp`, `junction`, `predicted_vehicles`, `prediction_horizon_hours`, `model_version`, `actual_vehicles` | Legacy `/api/v1/traffic/predict` ke predictions. 13 rows the |
| `video_jobs` | `id`, `filename`, `stored_path`, `preview_path`, `output_path`, `status`, `road_id`, `lane_count`, `line_orientation`, `line_position`, `capacity_per_interval`, `interval_seconds`, `frame_stride`, `fps`, `frame_count`, `duration_seconds`, `processed_frames`, `total_vehicles`, `summary_json`, `error`, timestamps | Upload kiya gaya video aur uski processing status/config |
| `vehicle_crossings` | `id`, `job_id` (FK), `track_id`, `vehicle_type`, `confidence`, `direction`, `lane_id`, `frame_index`, `timestamp_seconds`, `center_x`, `center_y` | Ek track ki virtual line crossing |
| `vehicle_observations` | `id`, `job_id`, `road_id`, `lane_id`, `vehicle_type`, `direction`, `vehicle_count`, `total_count`, `window_start`, `window_seconds` | Har time-window me class/lane/direction wise count |
| `congestion_records` | `id`, `job_id`, `road_id`, `lane_id`, `total_count`, `capacity`, `density_ratio`, `congestion_level`, `reason`, `window_start` | Capacity ratio se nikal gaye congestion level |
| `signal_simulations` | `id`, `job_id`, `road_id`, `approach`, `vehicle_count`, `green_seconds`, `cycle_seconds`, `baseline_green_seconds`, `baseline_cycle_seconds`, `explanation` | Advisory signal simulation ke per-approach results |

Camera wali 4 tables verification ke waqt empty thin (abhi koi video upload nahi hua tha).

### 7.3 Create, Read, Update, Delete kaise hota hai?

| Operation | Kahan | Detail |
|---|---|---|
| **Create** | `services/database.py:12,47`; `api/traffic.py:34`; `api/video.py:50`; `api/signal.py:61-78`; `video_processor.py` | `db.add(...)`, `db.commit()` se rows |
| **Read** | `services/database.py:19-45`; `api/traffic_ext.py`; `api/video.py:139-266`; `api/ml/history` equivalents | `.query().filter().order_by().offset().limit()` |
| **Update** | `services/database.py:54` (`update_prediction_actual`), `video_processor.py` me job status/processed_frames update | `.first()` ya `db.get()` se object mila kar field change + commit |
| **Delete** | `api/video.py:301-317` | Pehle crossings/observations/congestion/signal rows, phir files, phir job row delete |

> Note: `update_prediction_actual()` exist karta hai par koi endpoint use nahi karta. SQLite me FK declare hain par `PRAGMA foreign_keys=ON` nahi hai; delete manual hai.

### 7.4 Database flow diagram chhota version

```mermaid
erDiagram
    VIDEO_JOBS ||--o{ VEHICLE_CROSSINGS : "job_id"
    VIDEO_JOBS ||--o{ VEHICLE_OBSERVATIONS : "job_id"
    VIDEO_JOBS ||--o{ CONGESTION_RECORDS : "job_id"
    VIDEO_JOBS ||--o{ SIGNAL_SIMULATIONS : "job_id"
    VIDEO_JOBS {
        int id PK
        string status
        string road_id
        json summary_json
    }
    VEHICLE_CROSSINGS {
        int job_id FK
        int track_id
        string direction
        int lane_id
    }
    VEHICLE_OBSERVATIONS {
        int job_id FK
        string window_start
        int vehicle_count
    }
    CONGESTION_RECORDS {
        int job_id FK
        string congestion_level
        float density_ratio
    }
    TRAFFIC_LOGS {
        int id PK
        string junction
        int vehicle_count
    }
    PREDICTION_LOGS {
        int id PK
        float predicted_vehicles
    }
```

---

## 8. API Documentation

Base URL: `http://localhost:8000` · Docs: `/docs`, `/redoc`, `/openapi.json`.

### 8.1 App-level aur health

| Method | Endpoint | Purpose | Required data | Response | File |
|---|---|---|---|---|---|
| GET | `/health` | Service + DB health | — | `{status, version, database}` | `app/api/health.py:11` |
| GET | `/{full_path:path}` | SPA fallback; real file ya `index.html` | browser path | HTML/file | `app/main.py:50` |
| GET | `/` (sirf tab jab `frontend/dist` na ho) | JSON hello | — | `{message, version, docs}` | `app/main.py:64` |

### 8.2 Legacy traffic APIs — `/api/v1/traffic`

| Method | Endpoint | Purpose | Required data | Response | File |
|---|---|---|---|---|---|
| POST | `/detect` | Base64 image se vehicle detect | `{image_base64}` | `{vehicle_count, detections, congestion_level}` | `traffic.py:17` |
| POST | `/log` | Traffic log store karo | `junction`, `vehicle_count`, `congestion_level(low/medium/high)`, `source(detection/manual/csv)`, optional `extra_data` | Created log + `id`, `timestamp` | `traffic.py:34` |
| GET | `/logs` | Recent logs | query `junction?`, `hours 1..720` (24), `limit 1..1000` (100) | List of logs | `traffic.py:39` |
| POST | `/predict` | Legacy future prediction + prediction log | `{junction, hours_ahead 1..24}` | `{junction, predicted_vehicles, hours_ahead, confidence}` | `traffic.py:50` |
| GET | `/predictions/{junction}` | Prediction history | path `junction`, `limit 1..100` | List of prediction rows | `traffic.py:83` |
| GET | `/congestion/{junction}` | Latest congestion level | path `junction` | `{junction, congestion_level, vehicle_count, timestamp?}` | `traffic.py:92` |
| GET | `/stats/{junction}` | Junction statistics | path `junction`, `hours 1..720` | avg/max/min/total/latest | `traffic.py:108` |

### 8.3 SADG ML APIs — `/api/ml`

| Method | Endpoint | Purpose | Required data | Response | File |
|---|---|---|---|---|---|
| GET | `/info` | Dataset identity, feature dictionary, thresholds, model card, preview rows, graph | — | Big info object | `ml_router.py:29` |
| GET | `/summary` | Split summary + per-location status | query `split=all/train/test` (test) | rows, avg/min/max/std, distribution, location_status | `ml_router.py:34` |
| GET | `/analytics` | Trend, hourly, peak hours, correlations | `split`, optional `location_id 0..35` | analytics object | `ml_router.py:39` |
| GET | `/history` | Server-filtered rows | `split`, `location_id?`, `level?`, `order`, `sort`, `limit 1..1000`, `offset`, `search?` | `{total, offset, limit, filters, stats, has_more, rows}` | `ml_router.py:47` |
| GET | `/samples` | Prediction ke liye selectable windows | `location_id 0..35`, `split train/test`, `limit 1..500`, `offset` | `{location_id, split, total, rows}` | `ml_router.py:65` |
| POST | `/predict` | Real row ka next-index prediction | `{location_id 0..35, split, sample_index, overrides{feature_0..9: 0..1}}` | `{input, overrides_applied, prediction, actual, lags_used, model}` | `ml_router.py:80` |
| GET | `/model-info` | Model + thresholds + feature blocks | — | subset of info | `ml_router.py:105` |

**Error codes:** galat override key/range → `422`, row na mile → `404`, artifacts missing → `503`.

### 8.4 Vision APIs

| Method | Endpoint | Purpose | Required data | Response | File |
|---|---|---|---|---|---|
| GET | `/api/vision/status` | YOLO status aur classes | — | `{loaded, weights, fallback, custom_dataset_available, classes, note}` | `vision.py:31` |
| POST | `/api/vision/detect` | Uploaded image detect | multipart `file` (`image/*`), form `confidence` default 0.35 | `{width, height, counts, detections, preview_base64, model}` | `vision.py:36` |
| POST | `/api/vision/detect/base64` | Base64 image detect | `{image_base64, confidence 0.05..0.95}` | upar wala detection object | `vision.py:49` |
| POST | `/api/v1/traffic/detect/upload` | Legacy alias of upload detect | multipart `file`, `confidence` | upar wala detection object | `vision.py:61` |

### 8.5 Video APIs — `/api/video`

| Method | Endpoint | Purpose | Required data | Response | File |
|---|---|---|---|---|---|
| POST | `/upload` | Video upload + processing queue | multipart `file` (.mp4/.avi/.mov/.mkv/.webm/.m4v, ≤500 MB) + `road_id`, `lane_count 1..12`, `line_orientation`, `line_position 0..1`, `capacity_per_interval`, `interval_seconds 1..3600`, `frame_stride 1..60`, `process` | job dict + `processing_scheduled` | `video.py:50` |
| GET | `/jobs` | Job list | `status?`, `limit 1..200`, `offset` | `{total, limit, offset, jobs}` | `video.py:132` |
| GET | `/status/{job_id}` | Single job status | path `job_id` | job dict, 404 if missing | `video.py:152` |
| GET | `/{job_id}/result` | Complete result bundle | `crossing_limit 1..1000` (200) | `{job, crossings, observations, congestion, forecast, signal}` | `video.py:157` |
| GET | `/{job_id}/crossings` | Crossing rows page | `limit`, `offset` | `{job_id, total, limit, offset, rows}` | `video.py:219` |
| GET | `/{job_id}/observations` | Observation rows page | `limit`, `offset` | `{job_id, total, limit, offset, rows}` | `video.py:244` |
| GET | `/{job_id}/preview` | Annotated preview JPEG | path `job_id` | `FileResponse(image/jpeg)` | `video.py:269` |
| GET | `/{job_id}/output` | Annotated MP4 | path `job_id` | `FileResponse(video/mp4)` | `video.py:276` |
| POST | `/{job_id}/reprocess` | Job dobara chalao | path `job_id` | `{job_id, status:"queued", processing_scheduled:true}`, 409 if processing | `video.py:283` |
| DELETE | `/{job_id}` | Job + child rows + files delete | path `job_id` | `{deleted_job_id, files_removed}`, 409 if processing | `video.py:301` |

### 8.6 Camera-derived traffic, forecast aur metrics

| Method | Endpoint | Purpose | Required data | Response | File |
|---|---|---|---|---|---|
| GET | `/api/traffic/current` | Road ka latest observation window | `road_id` (road-1) | availability, totals, counts by class/lane/direction, congestion | `traffic_ext.py:22` |
| GET | `/api/traffic/history` | Observation history | `road_id?`, `job_id?`, `vehicle_type?`, `limit`, `offset` | `{total, limit, offset, rows}` | `traffic_ext.py:70` |
| GET | `/api/traffic/congestion` | Congestion history | `road_id?`, `lane_id?`, `limit`, `offset` | paginated congestion rows | `traffic_ext.py:101` |
| GET | `/api/forecast` | Advisory count forecast | `road_id`, `horizon 1..12`, `job_id?` | `{method, advisory:true, predictions, history_points...}` | `traffic_ext.py:129` |
| GET | `/api/ml/metrics` | SADG model metrics note | — | `{model, thresholds, dataset, feature_blocks, note}` | `traffic_ext.py:139` |

### 8.7 Signal APIs — `/api/signal`

| Method | Endpoint | Purpose | Required data | Response | File |
|---|---|---|---|---|---|
| POST | `/simulate` | Demand-based green time | `{approaches:[{name, vehicle_count}], cycle_seconds 30..240, lost_time_seconds, min_green_seconds, max_green_seconds, road_id, job_id?, save}` | simulation result + `saved_ids` | `signal.py:48` |
| GET | `/latest` | Saved simulations | `road_id?`, `limit 1..200` | `{rows}` | `signal.py:83` |

---

## 9. Feature-by-Feature Explanation

### Feature 1 — Real SADG dashboard aur analytics

1. **Kya karta hai?** 75,636 real rows se KPIs, charts, distribution aur insights dikhata hai.
2. **User kaise use kare?** `/` aur `/analytics` khole, Test/Train/All aur location select kare.
3. **Frontend files:** `Dashboard.jsx`, `TrafficAnalytics.jsx`, `components/charts/TrafficCharts.jsx`, `utils/insights.js`, `hooks/useApi.js`.
4. **Backend files:** `api/ml_router.py`, `services/ml_state.py`, `ml/preprocessing.py`.
5. **DB changes:** Koi nahi. Data CSV se aata hai, SQLite me nahi.
6. **Flow:** page mount → `/api/ml/summary` + `/api/ml/analytics` → `ml_state.ensure_loaded()` → aggregates → JSON → charts.

### Feature 2 — Network Map (6x6 sensors)

1. **Kya karta hai?** 36 sensors ka schematic grid dikhata hai, click par selected sensor detail.
2. **User kaise use kare?** `/map` khole, tile click kare.
3. **Frontend files:** `TrafficMap.jsx`, `components/charts/TrafficCharts.jsx`.
4. **Backend files:** `ml_router.py` (`summary`, `analytics`).
5. **DB changes:** Koi nahi.
6. **Flow:** `summary.location_status` se level map banayi jati hai; UI me clearly likha hai GPS coordinates nahi hain.

### Feature 3 — Historical Records

1. **Kya karta hai?** Search, filters, sorting aur pagination ke saath rows dikhata hai.
2. **User kaise use kare?** `/history` me search type kare (≥2 chars, 350 ms debounce), level chip dabaye, page badale.
3. **Frontend files:** `HistoricalData.jsx`, `components/tables/DataTable.jsx`.
4. **Backend files:** `ml_router.py:47`, `ml_state.py:389` (`history()`).
5. **DB changes:** Koi nahi.
6. **Flow:** query params backend → filtered/sorted DataFrame slice → `{total, rows, has_more}` → table update.

### Feature 4 — Congestion Prediction playground

1. **Kya karta hai?** Real window ke agle 15-min index ka prediction aur actual se comparison.
2. **User kaise use kare?** `/prediction` → split/sensor/window chuno → optional lag override → Run Prediction.
3. **Frontend files:** `CongestionPrediction.jsx`, `api/mlApi.js`.
4. **Backend files:** `ml_router.py:80`, `ml_state.py:491`, `ml/model/*`.
5. **DB changes:** Is endpoint ki apni table nahi. (Legacy `/api/v1/traffic/predict` alag se `prediction_logs` me likhta hai.)
6. **Flow:** POST → row lookup → overrides → pipeline.predict → level classify → JSON → predicted/actual badges.

### Feature 5 — Dataset Explorer aur Model Info

1. **Kya karta hai?** Dataset shape, feature dictionary, thresholds, adjacency matrix aur model metrics dikhata hai.
2. **User kaise use kare?** `/dataset` aur `/model`.
3. **Frontend files:** `DatasetOverview.jsx`, `ModelInfo.jsx`.
4. **Backend files:** `ml_router.py:29,105`, `ml_state.py:549`, `ml/model/metadata.json`, `training_report.json`.
5. **DB changes:** Koi nahi.
6. **Flow:** `/api/ml/info` → module-level cache → feature dictionary + graph edges + model card → UI panels.

### Feature 6 — Still image vehicle detection

1. **Kya karta hai?** Uploaded image me car/motorcycle/bus/truck detect karke boxes + preview deta hai.
2. **User kaise use kare?** `/video` page ke niche image choose kare, confidence set kare.
3. **Frontend files:** `VideoAnalysis.jsx`, `api/videoApi.js`.
4. **Backend files:** `api/vision.py`, `services/vision.py`.
5. **DB changes:** Koi nahi. Ye subsystem DB me nahi likhta.
6. **Flow:** multipart → bytes → YOLO → detections → annotated JPEG base64 → UI preview/table.

### Feature 7 — Video upload, tracking aur counting

1. **Kya karta hai?** Recorded video me vehicles track karta hai, virtual line cross counts aur lane/direction rows banata hai.
2. **User kaise use kare?** `/video` → file + road/lane/line settings → upload → job list se progress dekhe.
3. **Frontend files:** `VideoAnalysis.jsx`, `api/videoApi.js`.
4. **Backend files:** `api/video.py`, `services/video_processor.py`, `services/vision.py`, `services/line_counter.py`, `services/video_store.py`.
5. **DB changes:** `video_jobs` me job; `vehicle_crossings`, `vehicle_observations`, `congestion_records` me results; `signal_simulations` optional.
6. **Flow:** upload → queued job → background processing → 2.5s polling → completed → `/result` bundle → tables/preview/MP4.

### Feature 8 — Congestion, advisory forecast aur signal simulation

1. **Kya karta hai?** Capacity ratio se level batata hai; last 3 intervals se advisory forecast; demand se green-time suggestion.
2. **User kaise use kare?** Video result ke niche ye panels apne aap dikhte hain.
3. **Frontend files:** `VideoAnalysis.jsx` (result panels).
4. **Backend files:** `services/congestion.py`, `services/observation_forecast.py`, `services/signal_sim.py`, `api/video.py:193-207`.
5. **DB changes:** Congestion rows save; signal rows save (agar `save=true`).
6. **Flow:** counts → `classify_congestion()` → `forecast_counts()` → `signal_sim.simulate()` → result JSON. Sab advisory hain, real controller nahi chalte.

### Feature 9 — Legacy traffic log/predict API aur demo scripts

1. **Kya karta hai?** Purana junction-based API jo `traffic.db` me logs aur predictions rakhta hai.
2. **User kaise use kare?** `scripts/demo.py` ya direct curl.
3. **Frontend files:** Abhi ka React UI is use nahi karta.
4. **Backend files:** `api/traffic.py`, `services/database.py`, `services/detection.py`, `services/prediction.py`.
5. **DB changes:** `traffic_logs`, `prediction_logs`.
6. **Flow:** POST `/log` → insert; POST `/predict` → legacy model/naive fallback → `prediction_logs` insert.

### Feature 10 — Theme aur responsive shell

1. **Kya karta hai?** Light/dark theme aur mobile drawer.
2. **User kaise use kare?** Header me sun/moon button; mobile me hamburger.
3. **Frontend files:** `ThemeContext.jsx`, `index.html`, `Header.jsx`, `AppLayout.jsx`, `Sidebar.jsx`, `index.css`.
4. **Backend files:** Koi nahi.
5. **DB changes:** Koi nahi; theme localStorage me.
6. **Flow:** toggle → state change → `<html class="dark">` + CSS variables → poora UI badal jata hai.

---

## 10. Important Code Explanation

Neeche "code paste" nahi, samjhaya gaya hai. Line numbers actual files ke hain.

### 10.1 `backend/app/main.py`

- **Lines 13-18 (`lifespan`)**: server start hote hi `init_db()` chalayi hai, matlab tables exist nahi to ban jayengi. Phir upload/preview/video folders `mkdir(..., exist_ok=True)` se banate hain. `yield` ke baad shutdown code kuch nahi karta.
- **Lines 20-25**: FastAPI object banta hai. Title/version `config.py` se aate hain.
- **Lines 27-33**: CORS middleware. Browser ko 5173 se 8000 par call karne deta hai.
- **Lines 35-44**: 10 routers include. Har prefix alag hai, isliye conflict nahi.
- **Lines 46-48**: `frontend_dist` path nikalta hai. Agar `frontend/dist` hai to `/assets` static mount.
- **Lines 50-62**: Catch-all GET. Pehle check karta hai path `api/`, `health`, `docs`, `openapi`, `redoc` se to nahi shuru — agar haan to 404. Warna real file mile to FileResponse, nahi to `index.html`. Isi ko SPA fallback bolte hain.
- **Lines 63-70**:agar build folder hi na ho to sirf JSON root message. Abhi ye branch inactive hai.

### 10.2 `backend/app/config.py`

- **Line 6**: `PROJECT_ROOT` = `parents[2]`, matlab `backend/app/config.py` se upar do level → project root.
- **Lines 10-14**: app name/version/debug/host/port defaults. Python code me host/port nahi padhe jate; uvicorn CLI deta hai.
- **Line 16**: DB URL default `sqlite:///./traffic.db`. CWD matter karta hai.
- **Line 18**: CORS origins list.
- **Lines 20-24**: model/dataset paths. Kuch unused hain aur kuch repo-root CWD ke liye likhe hain; from `backend/` chalate waqt fallback kaam karta hai.
- **Lines 27-34**: upload/processed directories, YOLO weights, confidence, max frames.
- **Lines 36-40**: `.env` load, case-insensitive env vars, aur `settings` singleton.

### 10.3 `backend/app/database/__init__.py`

- **Line 5**: engine banta hai; `check_same_thread=False` FastAPI ke threaded use ke liye.
- **Line 6**: `SessionLocal` har request/session ke liye nayi session banayega.
- **Line 7**: `Base` jis se models inherit karte hain.
- **Lines 9-14**: `get_db()` generator. `yield db` se route ko session milta hai; `finally: db.close()` se cleanup guarantee hota hai.
- **Lines 16-18**: `init_db()` models import karke `create_all()` chalata hai.

### 10.4 `backend/app/models/__init__.py`

Har class ek SQLAlchemy table hai. `Column`, `Integer`, `String`, `Float`, `DateTime`, `ForeignKey` se columns define hote hain. `traffic_logs` aur `prediction_logs` legacy hain; baaki 5 camera subsystem ke liye additive hain. `index=True` wale columns fast filtering ke liye hain.

### 10.5 `backend/app/services/ml_state.py` — sabse important ML file

- **Line 36 (`CACHE`)**: module-level dictionary. Pehli baar load ke baad DataFrame/model yahin rehta hai, har request par 23 MB CSV dobara nahi padhi jati.
- **Lines 61-146 (`_feature_dictionary`)**: `feature_0..47` ka human-readable matlab banata hai — Dashboard/Dataset page yahi dikhate hain.
- **Lines 147-178 (`_period_info`)**: dataset time period aur sequence length nikalta hai.
- **Lines 179-188 (`_load_model`)**: joblib se persisted pipeline aur metadata load karta hai.
- **Lines 189-204 (`_adjacency_edges`)**: adjacency CSV se 43 undirected edges banata hai. Ye sirf display ke liye hai; model me graph input nahi jata.
- **Lines 205-218 (`ensure_loaded`)**: lock ke andar check karta hai "cache me hai?" — nahi to CSV, model, metadata, graph load.
- **Lines 221-236 (`row_to_dict`)**: ek DataFrame row ko JSON-friendly dict me badalta hai.
- **Lines 276-337 (`summary`)**: rows, avg/min/max/std, distribution, top locations, location_status.
- **Lines 338-388 (`analytics`)**: trend, hourly pattern, peak hours, lag-1 correlation.
- **Lines 389-466 (`history`)**: filters lagaye, sort kiya, total nikal ke page slice return kiya.
- **Lines 467-490 (`samples`)**: kisi location ke selectable windows.
- **Lines 491-548 (`predict`)**: row dhundhta hai, `feature_0..9` overrides apply karta hai, model.predict chalata hai, threshold se level decide karta hai, actual value bhi return karta hai.
- **Lines 549+ (`info`)**: poora model card + feature dictionary + graph + preview rows.

### 10.6 `backend/app/api/ml_router.py`

- Ye file "thin controller" hai. Har function settings/query validate karta hai aur `ml_state` ko call karta hai.
- `post_predict()` (line 80) `PredictBody` se body leti hai. `overrides` me sirf `feature_0..feature_9` keys allowed hain aur value 0..1. Galat input FastAPI khud `422` return karta hai.
- Line 105 ka `get_model_info()` sirf model/threshold/feature blocks wala chhota response deta hai.

### 10.7 `backend/app/services/vision.py`

- **Line 20**: COCO vehicle classes `{2: car, 3: motorcycle, 5: bus, 7: truck}`.
- **Lines 33-58 (`_load_model`)**: `YOLO(weights)` load karta hai; fail hone par fallback. Thread lock race condition rokta hai.
- **Lines 59-72 (`model_info`)**: loaded status, weights path, classes, note.
- **Lines 83-111**: YOLO result ko simple detections list me badalta hai: class, id, confidence, bbox, center, track_id.
- **Lines 112-131**: single frame detection aur tracking; `tracker="bytetrack.yaml"`, `persist=True`.
- **Lines 132-158 (`annotate_frame`)**: boxes/class labels draw karke annotated frame banata hai.
- **Lines 167-189 (`detect_image_bytes`)**: bytes → numpy image → detection → counts → preview JPEG base64 → final dict.

### 10.8 `backend/app/services/line_counter.py`

- **Lines 41-47 (`_geometry`)**: line horizontal ya vertical hai, uske hisaab se coordinates.
- **Lines 48-53 (`_direction`)**: center line ke kis side hai; side change par direction decide: `towards_bottom/top` ya `left_to_right/right_to_left`.
- **Lines 54-62 (`_lane`)**: vehicle ke center ko 0..lane_count-1 lane me assign karta hai.
- **Lines 63-101 (`update`)**: jab tak track line ke paas (min_delta se kam) hai, arm nahi hota; cross hone par ek hi baar count hota hai. Isse same vehicle do baar count nahi hoti.
- **Lines 102-114 (`age_out`)**: 90 frames se purane tracks hata deta hai.

### 10.9 `backend/app/api/video.py`

- **Lines 37-47 (`_safe_processed_path`)**: path traversal rokta hai; file processed/upload directory ke andar hi honi chahiye.
- **Lines 50-127 (`upload_video`)**: extension, size, form validation; `video_jobs` row; file save; BackgroundTask schedule.
- **Lines 132-149 (`list_jobs`)**: status filter + count + ordered pagination.
- **Lines 157-217 (`job_result`)**: job, crossings, observations, congestion fetch; forecast aur signal service call; ek bundle return.
- **Lines 269-280**: preview aur output FileResponse.
- **Lines 283-299 (`reprocess_job`)**: processing me nahi to naya background task.
- **Lines 301-317 (`delete_job`)**: child rows → files → job; processing me ho to `409`.

### 10.10 `backend/app/services/video_processor.py`

- Ye sabse lambha background pipeline hai.
- Apna `SessionLocal()` banata hai kyunki background task request session ke baad chal ti hai.
- `_JOB_LOCK` ek waqt me ek hi video process karta hai.
- `cv2.VideoCapture` se frames, `frame_stride` aur `max_video_frames=1800` cap.
- Har frame me `vision.track_frame` → tracked vehicles; `VirtualLineCounter.update()` → crossings list.
- Har `interval_seconds` ke baad observations aur congestion rows banate hain; road-level (`lane_id=None`) aur per-lane dono.
- Har 30 processed frames par commit; end me summary JSON, preview, annotated MP4, status `completed`.
- Exception aaye to rollback + status `failed` + error text.

### 10.11 `backend/app/services/congestion.py`, `observation_forecast.py`, `signal_sim.py`

- `congestion.py`: ratio = count/capacity; `<0.35 low`, `<0.65 moderate`, `<0.85 high`, `>=0.85 severe`. Reason aur thresholds bhi return karta hai.
- `observation_forecast.py`: last 3 counts ko 0.5/0.3/0.2 weight, upar last 6 se linear trend. `advisory:true` hota hai — Matlab ye trained forecast nahi.
- `signal_sim.py`: cycle me se lost time hatata hai, demand ke hisaab se green divide karta hai, min/max green clamp karta hai aur baseline (equal split) se compare karta hai.

### 10.12 `frontend/src/App.jsx`

- Lines 9-16: aatho pages `lazy` imports — pehle sirf needed chunk download hota hai.
- Lines 18-35: inline NotFound component.
- Lines 37-59: providers aur route tree. `<Route element={<AppLayout />}>` nested routes ka matlab har page ke upar same shell.

### 10.13 `frontend/src/hooks/useApi.js`

- Line 3: `useApi(fetcher, deps=[])`.
- Lines 4-7: data/error/loading/nonce states.
- Lines 8-9: `fetcherRef` latest function ko yaad rakhta hai.
- Lines 11-30: effect — loading true, error clear, fetcher call, success/error/finally me state update. `active=false` stale response rokta hai.
- Line 32: `refetch()` nonce badalta hai → effect dobara.
- Line 34: object return: `{data, error, loading, refetch, setData, setError}`.

### 10.14 `frontend/src/api/mlApi.js` aur `videoApi.js`

- Dono me `BASE = ''` hai, matlab relative URLs. Dev me Vite proxy, prod me backend same origin.
- `request()` helper JSON parse karta hai; HTTP error par `ApiError`/`VideoApiError` me `status` aur `detail` milta hai.
- Network fail par friendly message diya gaya hai ki backend port 8000 par chal raha hai ya nahi.
- `getMlInfo()` module-level cache rakhta hai; `force=true` diya gaya hai par koi caller use nahi karta (troubleshooting dekho).

### 10.15 `frontend/src/pages/CongestionPrediction.jsx`

- Lines 33-44: info, model-info aur samples load.
- Lines 72-89: `runPrediction()` — POST body banayi, result/error state set.
- Lines 91-98: `resetForm()`.
- Lines 112-223: partition/sensor/window selects aur 10 lag override inputs (min 0, max 1, step 0.01).
- Lines 310-448: result UI — predicted vs actual, badges, gap, input context, lag table.
- Lines 450-484: `ModelSummary` — test MAE/RMSE/R² aur `/model` link.

### 10.16 `frontend/src/pages/VideoAnalysis.jsx`

- Lines 81, 102-159: vision status, job list aur 2.5s polling.
- Lines 167-229: upload, reprocess, delete actions.
- Lines 279-385: upload form.
- Lines 467-674: job detail — summary, preview, class/lane/direction counts, congestion, forecast, signal, MP4 link.
- Lines 696-784: Observations/Crossings tabs.
- Lines 786-874: still-image detection form aur results.

---

## 11. Data Flow Diagrams

### 11.1 Main architecture

```mermaid
flowchart LR
    U[User Browser] -->|localhost 8000 ya 5173| FE[React Frontend]
    FE -->|/api/* fetch| BE[FastAPI Backend :8000]
    BE --> DB[(SQLite traffic.db)]
    BE --> CSV[(SADG CSV + Model pkl)]
    BE --> YOLO[YOLOv8n + ByteTrack]
    YOLO --> FILES[data/uploads + data/processed]
    DB --> BE
    CSV --> BE
    FILES --> BE
    BE -->|JSON / JPEG / MP4| FE
    FE -->|Charts, tables, badges| U
```

### 11.2 Frontend → backend → response sequence

```mermaid
sequenceDiagram
    participant User
    participant Page as React Page
    participant Hook as useApi
    participant Api as mlApi/videoApi
    participant BE as FastAPI
    participant Svc as Service
    participant Data as DB/CSV/YOLO

    User->>Page: Page open / filter / button click
    Page->>Hook: useApi(fetcher, deps)
    Hook->>Api: fetcher()
    Api->>BE: HTTP request (/api/...)
    BE->>Svc: router → service call
    Svc->>Data: query / predict / detect
    Data-->>Svc: rows / prediction / detections
    Svc-->>BE: dict / model object
    BE-->>Api: JSON response
    Api-->>Hook: parsed data
    Hook->>Page: setData, loading=false
    Page-->>User: updated UI
```

### 11.3 Prediction flow

```mermaid
flowchart TD
    A[User selects split, sensor, window] --> B[POST /api/ml/predict]
    B --> C{PredictBody valid?}
    C -->|No| D[422 error → Notice]
    C -->|Yes| E[ml_state.predict]
    E --> F[Find real row in SADG DataFrame]
    F --> G[Apply feature_0..9 overrides]
    G --> H[Persisted sklearn pipeline predict]
    H --> I[Classify level using thresholds]
    I --> J[Return volume, level, actual, lags]
    J --> K[Frontend badges + gap + lag table]
```

### 11.4 Video processing flow

```mermaid
flowchart TD
    A[Upload video multipart] --> B[Create video_jobs row: queued]
    B --> C[Save file to data/uploads]
    C --> D[BackgroundTask process_video_job]
    D --> E[cv2 read frames]
    E --> F[YOLO + ByteTrack track_frame]
    F --> G[VirtualLineCounter update]
    G --> H[vehicle_crossings rows]
    H --> I[Aggregate per interval]
    I --> J[vehicle_observations + congestion_records]
    J --> K[Preview JPEG + annotated MP4]
    K --> L[status = completed]
    L --> M[UI polls /status then /result]
    M --> N[Tables, congestion, forecast, signal, preview]
```

### 11.5 Database flow

```mermaid
flowchart LR
    R[API Route] --> GS[get_db dependency]
    GS --> SL[SessionLocal]
    SL --> E[(SQLAlchemy Engine)]
    E --> SQL[(SQLite traffic.db)]
    R --> S[Service function]
    S --> SL
    SQL -->|rows/objects| S
    S --> R
```

### 11.6 Authentication flow — ye project me nahi hai

```mermaid
flowchart LR
    A[Any request] --> B{Auth middleware?}
    B -->|No| C[Directly router → service → response]
    C --> D[No token, no login, no session]
```

> Ye diagram isliye hai taaki confusion na ho: koi hidden login nahi hai. Production me auth add karni ho to yahin ek middleware/token check insert karoge.

---

## 12. How to Run the Project

### 12.1 Environment jo verify kiya gaya

| Tool | Version |
|---|---|
| Python | 3.14.4 |
| Node.js | 20.20.0 |
| npm | 10.8.2 |
| OS | macOS (Darwin) |

### 12.2 Installation

```bash
cd /Users/yashkhandelwal/Documents/traffic_congestion

# Root Node tools (concurrently etc.)
npm install

# Frontend dependencies
cd frontend
npm install
cd ..

# Backend virtual environment + Python packages
cd backend
python3 -m venv venv
./venv/bin/python -m pip install -r requirements.txt
cd ..
```

Ya root se `npm run install:all` bhi hai, par wo system `pip` use karta hai; venv wala upar wala tarika zyada safe hai.

> **Important fix jo is session me kiya gaya:** venv me `torch 2.14.1` adhoora tha — `libtorch_cpu.dylib` missing tha, jisse `import ultralytics` fail hota tha. Ye command chalayi gayi:
> ```bash
> ./venv/bin/python -m pip install --force-reinstall --no-deps torch==2.14.1 torchvision==0.29.1
> ```
> Koi source code nahi badla; sirf same-version library repair hui. Uske baad 36/36 tests pass.

### 12.3 Environment variables

Default values bina `.env` ke kaam karte hain.agar customize karna hai:

```bash
cp .env.example .env
```

Important defaults:

| Variable | Default | Note |
|---|---|---|
| `APP_NAME` | `AI Traffic Monitoring` | Swagger title |
| `APP_VERSION` | `1.0.0` | Health response |
| `DEBUG` | `true` | Production me `false` karo |
| `HOST` / `PORT` | `0.0.0.0` / `8000` | Uvicorn CLI use karta hai |
| `DATABASE_URL` | `sqlite:///./traffic.db` | CWD `backend/` honi chahiye |
| `CORS_ORIGINS` | `["http://localhost:5173","http://localhost:3000"]` | `.env` me **JSON array** hona chahiye |
| `YOLO_WEIGHTS_PATH` | `yolov8n.pt` | `backend/yolov8n.pt` maujud hai |
| `YOLO_CONFIDENCE` | `0.35` | Detection threshold |
| `MAX_VIDEO_FRAMES` | `1800` | Video processing cap |
| `UPLOAD_DIR` / `PROCESSED_DIR` | project ke `data/uploads`, `data/processed` | Startup par folders ban jate hain |
| `ML_DATASET_PATH` | (optional) | `ml/preprocessing.py` me SADG CSV path override karta hai |

> `.env.example:12` me comma-separated CORS likha hai: `CORS_ORIGINS=http://localhost:5173,http://localhost:3000`. pydantic-settings complex fields ke liye `json.loads` use karta hai, isliye `.env` me aapko `CORS_ORIGINS=["http://localhost:5173","http://localhost:3000"]` likhna padega.

### 12.4 Database setup

Koi manual migration nahi hai. Server start par `init_db()` `create_all()` chalata hai. `backend/traffic.db` pehle se hai.agar demo logs dobara seed karne hain:

```bash
cd scripts
python3 seed_db.py
# traffic.csv ke last 30 din ke 720 hourly rows, junction "1", source "csv"
# purane source='csv' rows delete karke dobara insert (idempotent)
```

### 12.5 Backend startup

```bash
# Option 1: root se
cd /Users/yashkhandelwal/Documents/traffic_congestion
npm run dev      # with --reload
npm run start    # without reload

# Option 2: directly
cd backend
./venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000

# Background me
nohup npm run start >> backend.log 2>&1 &
```

### 12.6 Frontend startup

```bash
# One-port: pehle build, phir backend hi serve karega
cd /Users/yashkhandelwal/Documents/traffic_congestion
npm run build
npm run start
# open http://localhost:8000

# Two-port hot reload
cd frontend
npm run dev -- --host 0.0.0.0 --port 5173
# open http://localhost:5173
```

### 12.7 Local URLs

| URL | Kya milta hai |
|---|---|
| `http://localhost:8000/` | Built React app (SPA) |
| `http://localhost:8000/docs` | Swagger UI |
| `http://localhost:8000/redoc` | ReDoc |
| `http://localhost:8000/openapi.json` | OpenAPI schema |
| `http://localhost:8000/health` | JSON health |
| `http://localhost:5173/` | Vite dev frontend |
| `http://localhost:5173/api/ml/summary?split=test` | Proxied backend API |

### 12.8 Verification commands

```bash
curl http://localhost:8000/health
curl 'http://localhost:8000/api/ml/summary?split=test'
curl 'http://localhost:8000/api/ml/analytics?split=test'
curl http://localhost:8000/api/vision/status
curl http://localhost:8000/api/video/jobs

curl -X POST http://localhost:8000/api/ml/predict \
  -H 'Content-Type: application/json' \
  -d '{"split":"test","location_id":0,"sample_index":800,"overrides":{"feature_9":0.6}}'

cd backend && ./venv/bin/python -m pytest tests -q -p no:warnings
cd .. && npm run build
cd scripts && python3 demo.py
```

### 12.9 ML retrain aur CLI predict

```bash
cd backend/ml
../venv/bin/python train_model.py
../venv/bin/python predict.py --location 0 --sample-index 800 --split test
../venv/bin/python predict.py --location 0 --sample-index 800 --split test --override feature_9=0.62
```

Legacy model retrain:

```bash
cd /Users/yashkhandelwal/Documents/traffic_congestion
python3 scripts/train_traffic_model.py
# writes backend/ml/traffic_prediction/model.pkl aur model_simple.pkl
```

---

## 13. Troubleshooting

| Problem | Reason | Fix |
|---|---|---|
| `ImportError: Library not loaded: libtorch_cpu.dylib` | venv me torch adhoora installed tha | `./venv/bin/python -m pip install --force-reinstall --no-deps torch==2.14.1 torchvision==0.29.1` (is session me fix kiya gaya) |
| `ModuleNotFoundError` | System Python use ho raha hai | Hamesha `backend/venv/bin/python` ya `source backend/venv/bin/activate` |
| Port 8000 already in use | Purana uvicorn chal raha hai | `lsof -ti:8000 | xargs kill`, phir start karo |
| Port 5173 already in use | Purana Vite chal raha hai | `lsof -ti:5173 | xargs kill` |
| Frontend purana data dikhaye | Backend `frontend/dist` serve karta hai | `npm run build` dobara chalao; one-port mode me refresh karo |
| `Traffic ML backend is unreachable...` | Backend 8000 par nahi hai | `npm run start` ya uvicorn start karo; `/health` check karo |
| `database: disconnected` | DB file/path galat ya SQL issue | Server ko `backend/` se chalao; `DATABASE_URL` check karo |
| `/api/ml/*` 500 with CSV error | `traffic_dataset_readable.csv` missing/moved | `ML_DATASET_PATH` set karo ya CSV project root me wapas rakho |
| `/api/ml/predict` 422 | Galat override key ya value 0–1 se bahar | Sirf `feature_0..feature_9` aur 0..1 value bhejo |
| `/api/ml/predict` 404 | Unknown `sample_index`/location/split | Pehle `/api/ml/samples?location_id=0&split=test` se valid index lo |
| `/api/ml/predict` 503 | Model artifacts missing | `cd backend/ml && ../venv/bin/python train_model.py` |
| `.env` load fail / CORS error | `CORS_ORIGINS` comma-separated hai | JSON array likho: `["http://localhost:5173","http://localhost:3000"]` |
| Pehli YOLO call slow | Weights load/decompress | `backend/yolov8n.pt` pehle se hai; phir bhi 2–5 sec lage to normal |
| ByteTrack import error | `lap` missing | `./venv/bin/python -m pip install "lap>=0.5.12"` |
| Video job `failed` | Unsupported extension, >500 MB, ya processor exception | `GET /api/video/status/{id}` me `error` dekho; supported: mp4/avi/mov/mkv/webm/m4v |
| Crossings 0 aa rahe hain | Line position/gdirection mismatch ya video me vehicles line cross nahi karte | `line_position`, `line_orientation` badlo; preview dekho |
| Preview/output 404 | Job complete nahi hua ya path missing | Status `completed` check karo; `/api/video/{id}/preview` aur `/output` try karo |
| Map page skeleton me atak jaye | `TrafficMap.jsx:44` me `&&` hai; ek API fail par error nahi dikhta | Dono `/summary` aur `/analytics` responses check karo; code me `&&` ko `||` karna padega |
| Retry kaam nahi karta (Dataset/Model/Prediction info) | `getMlInfo()` module-level cache, koi caller `force=true` nahi bhejta | Page reload karo ya `getMlInfo(true)` pass karo |
| Analytics par extra summary request | `TrafficAnalytics.jsx:43` me `summaryState` unused | Request harmless hai; optimization ke liye hata sakte hain |
| Form labels click nahi karte | `FormField` `htmlFor` mangta hai par prediction page `id` deta hai | `htmlFor="pred-split"` jaise props bhejo |
| 404 page ka title "Traffic Dashboard" | `Header.jsx:11-13` fallback `NAV_ITEMS[0]` | Minor UI bug; title logic fix karo |
| Purana guide galat lag raha hai | `PROJECT_GUIDE.md` 2023-10 ka hai | Ye `PROJECT_GUIDE_HINDI.md` current source se banaya gaya hai |
| `guide/chaptersData.js` ka `/guide` route 404 | Data file hai par route nahi | Ye file abhi orphan hai; viva notes ke liye padh sakte hain, UI me nahi dikhta |

---

## 14. Learning Guide

### 14.1 Padhne ka sahi order (beginner → advanced)

1. **README.md aur is guide ka Section 1–2** — project ka motivation aur tech stack samjho.
2. **Root `package.json`** — samjho ki `npm run dev` backend chalata hai aur `npm run build` frontend banata hai.
3. **`backend/app/main.py`** — server startup, CORS, routers, SPA fallback. Ye backbone hai.
4. **`backend/app/config.py` + `database/__init__.py` + `models/__init__.py`** — config aur DB setup.
5. **`frontend/src/main.jsx` → `App.jsx` → `layout/*`** — React kaise boot hota hai, routes aur shell kaise banti hai.
6. **`frontend/src/hooks/useApi.js` + `api/mlApi.js`** — frontend backend se kaise baat karta hai. Ye pattern baaki sab pages me same hai.
7. **`backend/app/api/ml_router.py` → `services/ml_state.py` → `ml/preprocessing.py`** — SADG data aur model ka core.
8. **`pages/Dashboard.jsx` aur `pages/TrafficAnalytics.jsx`** — data ko KPIs/charts me badalna.
9. **`pages/CongestionPrediction.jsx` + `ml_router.py:80` + `ml_state.py:491`** — poora prediction loop end-to-end.
10. **`pages/HistoricalData.jsx` + `ml_state.py:389`** — server-side filtering, sorting, pagination.
11. **`pages/DatasetOverview.jsx` + `pages/ModelInfo.jsx`** — feature dictionary, thresholds, model card.
12. **`backend/app/services/vision.py` + `api/vision.py` + `api/video.py`** — image/video APIs.
13. **`services/line_counter.py` + `services/video_processor.py`** — sabse complex logic; line crossing aur background job.
14. **`services/congestion.py` + `observation_forecast.py` + `signal_sim.py`** — chhote par important advisory algorithms.
15. **`backend/tests/`** — 36 tests padho; ye batate hain ki expected behaviour kya hai.
16. **Section 11 ke Mermaid diagrams** — poora system ek nazar me revise karo.

### 14.2 Concept map (kya kahan seekhoge)

| Seekhna hai | File |
|---|---|
| FastAPI app banana | `backend/app/main.py` |
| Env config | `backend/app/config.py` |
| SQLAlchemy ORM | `backend/app/models/__init__.py` |
| Dependency injection | `backend/app/database/__init__.py:9` |
| Pydantic validation | `backend/app/schemas/__init__.py`, `api/ml_router.py:18` |
| React routing | `frontend/src/App.jsx` |
| Custom hook | `frontend/src/hooks/useApi.js` |
| fetch wrapper | `frontend/src/api/mlApi.js` |
| Context API | `frontend/src/context/ThemeContext.jsx` |
| Lazy loading | `frontend/src/App.jsx:9-16` |
| Charts | `frontend/src/components/charts/TrafficCharts.jsx` |
| ML caching | `backend/app/services/ml_state.py:36,205` |
| YOLO inference | `backend/app/services/vision.py` |
| Background jobs | `backend/app/services/video_processor.py` |
| Testing | `backend/tests/*` |

### 14.3 Viva / interview ke liye likely questions

1. **SADG dataset kya hai aur kitni rows hai?**  
   36 sensors, 15-minute cadence, 75,636 rows; target normalized `traffic_volume` (0–1), vehicle count nahi.

2. **Frontend aur backend kaise connect hain?**  
   Dev me Vite proxy `/api` → `localhost:8000`; prod me backend khud `frontend/dist` serve karta hai.

3. **ML model kaunsa hai aur metrics kya hain?**  
   HistGradientBoostingRegressor; test MAE 0.024485, RMSE 0.036135, R² 0.96877 (metadata/report se aate hain, hardcode nahi).

4. **Train/test leakage kaise roka gaya?**  
   Chronological split; validation last 10% per location; test disjoint time windows. Legacy Metro script me rolling features `.shift(1)` se leakage roka gaya.

5. **`ml_state.CACHE` kyun hai?**  
   23 MB CSV aur model har request par load na ho; lazy load + reuse.

6. **Camera subsystem SADG se kyun mix nahi hota?**  
   SADG normalized index hai, camera actual vehicle count. Dono ke units alag hain; UI bhi ye batata hai.

7. **YOLO me kaunsu classes count hote hain?**  
   COCO IDs 2/3/5/7 = car/motorcycle/bus/truck. Custom Dataset A weights nahi hain, isliye custom accuracy claim nahi.

8. **Virtual line double counting kaise rokti hai?**  
   Track tab tak arm nahi hota jab tak line se `min_delta` door na ho; side change par sirf ek baar count.

9. **Congestion levels kaise decide hote hain?**  
   `count / capacity` ratio: `<0.35 low`, `<0.65 moderate`, `<0.85 high`, else `severe`.

10. **Forecast aur signal "advisory" kyun hain?**  
    Ye heuristics hain (weighted average + trend, demand-based green split); trained calibrated model ya real controller nahi.

11. **SQLite me kitni tables hain?**  
    7: do legacy, paanch camera subsystem ke liye.

12. **Authentication kahan hai?**  
    Nahi hai. Single-user app; production ke liye add karna padega.

13. **`useApi` me `active` flag kyun hai?**  
    Component unmount ya dependency badalne par purana response naya state overwrite na kare.

14. **SPA fallback kya hai?**  
    Backend kisi bhi non-API path par `frontend/dist/index.html` bhejta hai, taaki React Router route handle kare.

15. **Is session me kya fix kiya gaya?**  
    Broken PyTorch install repair kiya gaya (`libtorch_cpu.dylib` missing). Uske baad 36 tests pass, frontend build pass, dono servers running aur APIs verified.

### 14.4 End me ek chhota revision

```text
Browser
  → React page
  → useApi
  → fetch /api/...
  → FastAPI router
  → service (ml_state / vision / video_processor / congestion ...)
  → SQLite or SADG CSV or YOLO
  → JSON response
  → React state
  → charts/tables/badges
```

Agar ye ek line yaad ho gayi, to poora project samajhne ka foundation ban gaya.
