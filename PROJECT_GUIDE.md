# PROJECT_GUIDE.md — AI Traffic Monitoring & Congestion Prediction

> **Language:** Hinglish (Hindi + English mix) for easy understanding  
> **Last Updated:** 2026-10-23  
> **Project Root:** `/Users/yashkhandelwal/Documents/traffic_congestion`

---

## A. Project Explanation

**Kya hai ye project?**  
Ye ek **AI Traffic Monitoring & Congestion Prediction System** hai. Iska kaam hai:

1. **Traffic camera footage** se vehicles detect karna (cars, trucks, bikes, buses, etc.)
2. **Vehicle count** nikalna har frame/video segment ke liye
3. **Historical traffic data** (traffic.csv) analyze karke patterns samajhna
4. **Congestion level estimate** karna (low/medium/high) vehicle density ke basis pe
5. **Future traffic predict** karna ML model se
6. **Sab results ek dashboard pe dikhana** (React frontend) jahan charts, counts, predictions honge

**Complete Flow:**
```
Camera Video → YOLO Detection → Vehicle Counts → Store in DB
                                    ↓
Historical Data (traffic.csv) → ML Model → Traffic Prediction
                                    ↓
                    FastAPI Backend → React Dashboard → User
```

**Why useful?**  
- College final-year project ke liye perfect: CV + ML + Full-stack sab cover hota hai
- Real-world use case: smart cities, traffic management
- Demonstrable: video chalao, live counts dekho, predictions dekho

---

## B. Current Project Status

| Task | Status | Notes |
|------|--------|-------|
| Step 1: Inspect workspace and datasets | ✅ **Completed** | Dataset B found, Dataset A missing |
| Step 2: Set up project structure and environments | ✅ **Completed** | Backend + Frontend + venv working |
| Step 3: Validate and explore both datasets | ✅ **Completed** | Dataset B explored, 48,204 rows, 9 columns |
| Step 4: Build baseline vehicle detection pipeline | ⏳ Pending | Basic YOLO service created, needs model |
| Step 5: Test vehicle detection on sample images | ⏳ Pending | |
| Step 6: Process sample video and count vehicles | ⏳ Pending | |
| Step 7: Store timestamped vehicle counts | ⏳ Pending | DB schema ready |
| Step 8: Analyze historical traffic data | ✅ **Completed** | Feature engineering done (28 features) |
| Step 9: Train baseline traffic prediction model | ✅ **Completed** | RandomForest: R²=0.9852, MAE=155.53 |
| Step 10: Build FastAPI endpoints | ✅ **Completed** | Health, Detection, Logs, Prediction, Stats |
| Step 11: Build React dashboard | ✅ **Completed** | Original tab UI replaced by standalone Phase 1 six-page dashboard |
| Step 12: Connect frontend to backend | ✅ **Completed (Phase 2)** | Frontend now calls `/api/ml/*`; the backend serves both the SPA and the API on port 8000 |
| Step 16: Real dataset + trained model integration | ✅ **Completed (Phase 3–5)** | SADG dataset (75,636 rows) loaded, HistGradientBoosting trained (test R² 0.96877), all mock data removed |
| Step 13: Display counts, congestion, predictions | ✅ **Completed (Phase 1)** | Mock-data KPIs, charts, map snapshot, and demo predictor implemented |
| Step 14: Add error handling and tests | ✅ **Completed** | Existing backend suite plus Phase 1 build/browser verification |
| Step 15: Prepare demonstration and docs | ✅ **Completed** | README now documents Phase 1 and the existing backend separately |

**Known Errors / Blockers:**
- ❌ **Dataset A (Vehicle Detection):** 4,462 annotated images + XML files — **NOT FOUND** in workspace (Steps 4-6 blocked, user se path chahiye)
- ✅ **Dataset B (Traffic Prediction):** Found! `Metro_Interstate_Traffic_Volume.csv` moved to `data/raw/traffic.csv` — explored, cleaned, model trained
- **Dataset quality issue found:** raw CSV me 7,629 duplicate timestamps + ~12k missing hours the — training/seeding se pehle dedupe + hourly reindex kiya
- No git repository initialized

**Last Successfully Tested Step:** Real-data integration (2026-10-23): model retrained on the SADG CSV (test MAE 0.024485 / RMSE 0.036135 / R² 0.96877), ML endpoints verified with curl, single `npm run dev` serves frontend + backend on port 8000, `npm run build` passed, and headless Chrome verified all six pages (aggregates, train-filter row counts, severe-filter pagination, prediction end-to-end incl. 422 rejection path, 36-tile map selection, dataset identity card) with zero page errors. Mock modules are deleted; a repo-wide grep for `mockTraffic|predictCongestion|generateMock` returns nothing.

---

## B2. Frontend (Phase 1 build, now driven by real data)

**History:** the six-page dashboard was originally built standalone on a deterministic mock dataset (Phase 1). In Phase 2/3 the mock modules were **deleted** and every page was rewired to `/api/ml/*` responses computed from the real SADG dataset and the trained model. The UI shell below is unchanged.

**Implemented**
- Stack: React + Vite, JavaScript, Tailwind CSS, React Router DOM, Recharts, Lucide React
- Pages: Dashboard, Traffic Analytics, Traffic Map, Congestion Prediction, Historical Traffic Data, Dataset Overview
- Shared shell: fixed responsive sidebar, sticky header, mobile drawer, theme toggle, skip link
- Theme: light/dark with `localStorage` persistence and pre-paint boot script
- Data: **real dataset via `/api/ml`** — `src/api/mlApi.js` (fetch layer) + `src/hooks/useApi.js`; mock files removed
- Analytics: shared filtering, aggregation, sorting, formatting, missing-value helpers
- Prediction: playground backed by `POST /api/ml/predict` — real windows, override limited to `feature_0..9`, predicted-vs-actual card, model metrics read from `training_report.json`
- Map: schematic 6×6 sensor grid from `summary.location_status`; UI states clearly that the dataset has no GPS coordinates and no live feed is connected
- Tables: search, multi-filter, sorting, pagination, page-size control, empty state
- Reliability: route-level code splitting, `Suspense` loading fallback, React error boundary, 404 route

**Integration verification actually run (2026-10-23)**
- `npm run build` — passed; page-level chunks (Dashboard/Analytics/Map/Prediction/History/Dataset) split cleanly
- curl verification — `/api/ml/{info,summary,analytics,history,samples,model-info,predict}` all response shapes validated; 422/404/503 error paths asserted
- Headless Chrome — dashboard real aggregates, analytics train-count 45,396, history severe filter + two extra pages (300-row pages), prediction end-to-end with lag override + graceful 422 rejection message, 36 map tiles + selection, dataset identity card fields, theme toggle, mobile drawer — all PASS, zero page errors
- Repo grep — zero references to `mockTrafficData`, `prediction.js`, or any synthetic module

**Current limitations (unchanged by design, stated in the UI)**
- No live GPS or traffic feed; map is schematic (dataset has no sensor coordinates)
- Values are a normalized 0–1 traffic index, not vehicle counts
- No weather/holiday features exist in the dataset, so nothing weather-conditioned is shown or predicted
- Overrides allowed only for the ten lag features; all other columns come from the selected real window

---

## C. Folder and File Explanation

```
/Users/yashkhandelwal/Documents/traffic_congestion/
├── PROJECT_GUIDE.md          # This file - permanent project guide
├── README.md                 # Project overview (to be created)
├── .gitignore                # Git ignore rules
├── .env.example              # Environment variables template
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app entry point
│   │   ├── config.py         # Settings via pydantic-settings
│   │   ├── database/
│   │   │   └── __init__.py   # SQLAlchemy engine, session, init_db
│   │   ├── models/
│   │   │   └── __init__.py   # TrafficLog, PredictionLog ORM models
│   │   ├── schemas/
│   │   │   └── __init__.py   # Pydantic request/response models
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   ├── health.py     # GET /health
│   │   │   └── traffic.py    # Traffic API endpoints
│   │   └── services/
│   │       ├── __init__.py
│   │       ├── detection.py  # YOLO vehicle detection service
│   │       ├── prediction.py # Traffic prediction service (sklearn)
│   │       └── database.py   # DB CRUD operations
│   ├── ml/
│   │   ├── vehicle_detection/
│   │   ├── traffic_prediction/
│   │   └── evaluation/
│   ├── tests/
│   ├── requirements.txt      # Python dependencies
│   └── venv/                 # Python virtual environment (not in git)
├── frontend/
│   ├── index.html            # Vite entry HTML + theme boot script
│   ├── package.json          # Node dependencies
│   ├── vite.config.js        # Vite config (no Phase 1 API proxy)
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── main.jsx          # React entry point
│   │   ├── App.jsx           # Router, providers, lazy routes, 404
│   │   ├── index.css         # Tailwind layers and component styles
│   │   ├── components/       # common, charts, dashboard, tables
│   │   ├── context/          # ThemeContext (light/dark)
│   │   ├── api/mlApi.js      # fetch layer for /api/ml endpoints
│   │   ├── hooks/useApi.js   # tiny data-fetching hook
│   │   ├── layout/           # Sidebar, Header, AppLayout, navigation
│   │   ├── pages/            # Six real-data pages
│   │   └── utils/            # constants, analytics (index-scale formatters)
│   └── node_modules/         # Node dependencies (not in git)
├── data/
│   ├── README.md             # Data documentation
│   ├── raw/                  # Raw datasets (not in git)
│   └── processed/            # Processed data (not in git)
├── notebooks/                # Jupyter notebooks for exploration
├── scripts/                  # Utility scripts
│   ├── train_traffic_model.py  # Feature engineering + model training (verified)
│   └── seed_db.py              # Demo DB seed: CSV → traffic_logs (idempotent)
└── docs/                     # Additional documentation
```

---

## D. Setup Instructions

**Operating System:** macOS (Darwin)  
**Python:** 3.14.4  
**Node.js:** 20.20.0  
**npm:** 10.8.2

### Backend Setup
```bash
cd /Users/yashkhandelwal/Documents/traffic_congestion/backend

# Create virtual environment (already done)
python3 -m venv venv

# Activate environment
source venv/bin/activate

# Install dependencies (already done)
pip install -r requirements.txt

# Start backend server
./venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000

# Or run in background
nohup ./venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 > backend.log 2>&1 &
```

### Run everything (one command, one port)
```bash
cd /Users/yashkhandelwal/Documents/traffic_congestion

# API + built frontend together at http://localhost:8000
npm run dev          # backend serves frontend/dist and /api/ml
npm run build        # rebuild frontend (needed after frontend changes)
```

### Frontend development (hot reload)
```bash
cd /Users/yashkhandelwal/Documents/traffic_congestion/frontend
npm install
npm run dev -- --host 0.0.0.0 --port 5173     # Vite proxies /api and /health to 8000
```

### Verify Installation
```bash
curl http://localhost:8000/health
# Expected: {"status":"healthy","version":"1.0.0","database":"connected"}

curl 'http://localhost:8000/api/ml/summary?split=test' | head -c 200
# Expected: {"split":"test","rows":30240,...}

curl -s http://localhost:8000/ | grep -o '<title>[^<]*'
# Expected: the React app HTML (SPA served by the backend)
```

### Backend Tests (Step 14)
```bash
cd /Users/yashkhandelwal/Documents/traffic_congestion/backend

# Run all backend tests (uses a temporary SQLite DB, does not touch traffic.db)
./venv/bin/python -m pytest tests -q -p no:warnings
# Expected: 18 passed
```

**What is tested:** root + `/health`, log create/list/filter, field validation (422), congestion/stats with and without data, prediction fallback (no history), prediction with 200h history, prediction horizon validation (1–24), prediction log storage, and detection rejection of empty/invalid images (400).

### Troubleshooting Common Errors

| Error | Fix |
|-------|-----|
| `ModuleNotFoundError` | Activate venv: `source backend/venv/bin/activate` |
| `pydantic-core` build failed | Use Python 3.12 or update pydantic: `pip install "pydantic>=2.9"` |
| `sqlalchemy` TypeError | Upgrade: `pip install "sqlalchemy>=2.0.35"` |
| `scikit-learn` build failed | Use binary: `pip install --only-binary=scikit-learn scikit-learn` |
| `scipy` needs gfortran | Use binary: `pip install --only-binary=scipy scipy` |
| `pd.to_datetime` **hangs forever** | pandas 2.2.2 broken on Python 3.14 | `pip install --only-binary=pandas "pandas>=2.2.3"` (installs 3.0.6) |
| Frontend shows old API content | The backend serves `frontend/dist`; run `npm run build` in `frontend/` after code changes |
| Direct route 404 when hosted statically | Configure SPA fallback to `index.html` (Vite dev/preview already handle it) |
| Port already in use | Kill process: `lsof -ti:8000 | xargs kill` |

---

## E. Step-by-Step Development Roadmap

- [x] **Step 1:** Inspect workspace and datasets.
- [x] **Step 2:** Set up project structure and environments.
- [ ] **Step 3:** Validate and explore both datasets.
- [ ] **Step 4:** Build a baseline vehicle detection pipeline.
- [ ] **Step 5:** Test vehicle detection on sample images.
- [ ] **Step 6:** Process a short sample video and count vehicles.
- [ ] **Step 7:** Store timestamped vehicle counts and traffic observations.
- [ ] **Step 8:** Analyze historical traffic data.
- [ ] **Step 9:** Train and evaluate a baseline traffic prediction model.
- [x] **Step 10:** Build FastAPI endpoints for detection and prediction.
- [x] **Step 11:** Build the React dashboard.
- [x] **Step 12:** Connect the frontend to the backend.
- [x] **Step 13:** Display vehicle counts, congestion levels, and predicted traffic.
- [x] **Step 14:** Add error handling and tests.
- [ ] **Step 15:** Prepare a working demonstration and documentation.

---

## F. What To Do and What Not To Do

**✅ Do:**
- Work in small, understandable steps
- Explain the purpose of every important implementation in Hinglish
- Inspect files and data before making assumptions
- Test each step before moving to the next
- Keep dependencies and configuration documented
- Use a simple baseline model before attempting complex models
- Explain evaluation metrics and model limitations
- Maintain a record of commands, errors, fixes, and results
- Preserve existing user files and datasets

**❌ Do Not:**
- Delete or overwrite existing files without permission
- Download duplicate datasets unnecessarily
- Train on the test set or leak test data into training
- Claim that a model is accurate without evaluation
- Fabricate results, metrics, screenshots, or successful tests
- Expose API keys, credentials, or secrets
- Build unnecessary microservices or add unnecessary technologies
- Implement all modules at once without verification
- Claim real-time camera support if only prerecorded videos have been tested
- Claim future traffic predictions are reliable before evaluating them
- Start expensive training or download large model weights without explaining the expected cost, storage, and alternatives

---

## G. Dataset Guide

### Dataset A: Vehicle Detection
- **Expected:** ~4,462 training images + 1,123 test images with XML bounding-box annotations
- **Classes:** Multiple vehicle classes (car, truck, bus, motorcycle, etc.)
- **Format:** Images (JPG/PNG) + XML annotations (Pascal VOC format likely)
- **Current Status:** ❌ **NOT FOUND** — Need user to provide path

### Dataset B: Traffic Prediction (Metro Interstate Traffic Volume)
- **File:** `data/raw/traffic.csv` (moved from project root)
- **Rows:** 48,204 (after removing header)
- **Columns:** 
  - `holiday` — Holiday name (mostly NaN, ~1% have values like "Christmas Day", "Thanksgiving Day", etc.)
  - `temp` — Temperature in Kelvin
  - `rain_1h` — Rain volume in mm (1 hour)
  - `snow_1h` — Snow volume in mm (1 hour)
  - `clouds_all` — Cloudiness percentage
  - `weather_main` — Main weather category (Clouds, Clear, Rain, Drizzle, Mist, Haze, Fog, Thunderstorm, Snow, Squall, Smoke)
  - `weather_description` — Detailed weather description
  - `date_time` — Timestamp (hourly from 2012-10-02 09:00 to 2018-09-30 23:00)
  - `traffic_volume` — Target variable: hourly traffic volume (0-7280, mean ~3260)
- **Missing Values:** `holiday` column has 48,143 NaN (99.9%) — treat as "no holiday"
- **Date Range:** ~6 years of hourly data (2012-2018)
- **Note:** This is the UCI Metro Interstate Traffic Volume dataset, different from the originally expected `traffic.csv` with Junction/Vehicles columns. It includes weather features for richer prediction.
- **Current Status:** ✅ **FOUND & EXPLORED** — Ready for feature engineering and model training

**Preprocessing Needed:**
1. Parse `date_time` to datetime, extract features: hour, day_of_week, month, is_weekend, is_holiday
2. Fill `holiday` NaN with "None" or create binary `is_holiday` feature
3. Encode `weather_main` and `weather_description` (one-hot or label encoding)
4. Create lag features (traffic_volume at t-1, t-2, t-24, t-168)
5. Create rolling statistics (3h, 24h, 168h windows)
6. Split chronologically: train (2012-2016), val (2017), test (2018)

**Important Note:** Vehicle detection and congestion prediction are separate tasks. Dataset A gives vehicle counts from images/video. Dataset B gives historical traffic volume per hour with weather features. We connect them by using detection counts as "current traffic" and Dataset B for "historical patterns + prediction."

---

## H. Model and Evaluation Record

### Traffic Prediction Model (trained 2026-10-21, verified)

**Data cleaning (important — pehle leakage tha):**
| Stage | Rows | Note |
|-------|------|------|
| Raw CSV | 48,204 | duplicate timestamps: 7,629 (same hour, weather text alag) |
| Dedupe (keep first per hour) | 40,575 | warna `lag_1h` = apna hi target (leakage) |
| Hourly reindex + ffill | 52,551 hours | ~12k missing hours the — lags/rollings strictly hourly banane ke liye |
| Real observations only (train) | 40,417 | gap hours sirf history ke liye, target nahi |

**Features (22):** `hour, day_of_week, month, is_weekend, is_holiday, temp_c, rain_1h, snow_1h, clouds_all, weather_main_encoded, weather_desc_encoded, lag_{1,2,3,24,168}h, rolling_mean_{3,24,168}h, rolling_std_{3,24,168}h`
- Rolling features `.shift(1)` — current value include karte to R²=1.0 aata (target leakage)
- `holiday` NaN pehle `fillna('None')` (warna `dropna()` 48,143 rows uda deta tha)
- Split: chronological 70/15/15 (train 28,291 / val 6,063 / test 6,063)

**Results (test set, 15% = most recent data):**
| Model | Val MAE | Test MAE | Test RMSE | Test R² |
|-------|---------|----------|-----------|---------|
| Ridge (α=1) | 310.64 | 300.71 | 424.71 | 0.9540 |
| **RandomForest (50 trees, depth 12)** | **160.37** | **153.51** | **238.85** | **0.9854** |

**Best model:** RandomForest — `backend/ml/traffic_prediction/model.pkl` (bundle: model + feature_cols + weather encoders + weather_defaults + metrics)

**Top feature importances:** `lag_1h` 47.9%, `lag_168h` 31.2% (weekly seasonality), `hour` 16.1%, `lag_24h` 1.1%, `rolling_std_3h` 1.1%

**Known limitations (honestly):**
- Prediction-time weather features training-set defaults (median/mode) use karte hain — DB me weather columns nahi hain
- `confidence` ek heuristic hai: `test_r2 × 0.9^(hours_ahead-1)` — calibrated probability nahi
- Demo DB `scripts/seed_db.py` se seeded hai: CSV ke last 30 din (720 contiguous hourly rows, junction `1`), timestamps current hour pe anchor kiye — hour-of-day exact preserve, day-of-week shift mod 7 (2 din)
- `hours_ahead > 1` recursive hai (predicted value ko age history me feed karte hain); isliye confidence drop hota hai

---

## I. API Documentation

### Health Check
- **GET** `/health` — Returns service health status
- **Response:** `{ "status": "healthy", "version": "1.0.0", "database": "connected" }`

### Traffic Endpoints (prefix: `/api/v1/traffic`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/detect` | Detect vehicles from base64 image |
| POST | `/log` | Log traffic observation |
| GET | `/logs` | Get recent traffic logs |
| POST | `/predict` | Predict future traffic |
| GET | `/predictions/{junction}` | Get prediction history |
| GET | `/congestion/{junction}` | Get current congestion level |
| GET | `/stats/{junction}` | Get junction statistics |

#### Example: Vehicle Detection
```bash
curl -X POST http://localhost:8000/api/v1/traffic/detect \
  -H "Content-Type: application/json" \
  -d '{"image_base64": "..."}'
```
Response:
```json
{
  "vehicle_count": 5,
  "detections": [
    {"class": "car", "confidence": 0.92, "bbox": [100, 200, 300, 400]}
  ],
  "congestion_level": "medium"
}
```

#### Example: Traffic Prediction
```bash
curl -X POST http://localhost:8000/api/v1/traffic/predict \
  -H "Content-Type: application/json" \
  -d '{"junction": "1", "hours_ahead": 1}'
```
Response:
```json
{
  "junction": "1",
  "predicted_vehicles": 42.5,
  "hours_ahead": 1,
  "confidence": 0.75
}
```

---

## J. Troubleshooting

| Error | Root Cause | Fix Applied | Verification |
|-------|------------|-------------|--------------|
| `pydantic-core` build failed on Python 3.14 | PyO3 doesn't support Python 3.14 yet | Upgraded to `pydantic>=2.9` with pre-built wheel | `pip install` succeeded |
| `sqlalchemy` TypeError on Python 3.14 | Version 2.0.30 incompatible | Upgraded to `sqlalchemy>=2.0.35` | Server starts without error |
| `scikit-learn` build failed | Meson build needs Fortran compiler | Used `--only-binary=scikit-learn` | Installed v1.9.1 |
| `scipy` build failed | Needs gfortran | Used `--only-binary=scipy` | Installed v1.18.1 |
| `ultralytics` numpy conflict | v8.2.55 requires numpy<2.0 | Upgraded to `ultralytics>=8.3.0` | Compatible with numpy 2.5.4 |
| Health endpoint 404 | Router included without prefix | Verified endpoint at `/health` | `curl /health` returns 200 |
| `pd.to_datetime()` / `pd.DatetimeIndex()` **hang forever** | pandas 2.2.2 incompatible with Python 3.14 (datetime path me infinite block) | Upgraded: `pip install --only-binary=pandas "pandas>=2.2.3"` → installed **pandas 3.0.6** | `read_csv(parse_dates=)` = 0.05s on 48k rows |
| Training script → sirf 60 rows bache | `holiday` column me 48,143 NaN the, `dropna()` ne sab uda | `fillna('None')` before feature creation | 48,036 rows saved (pre-dedupe run) |
| Test R² = 1.0000 (suspicious) | Rolling features me current row ka value include tha (target leakage) | `.shift(1)` on all rolling features | Honest R² = 0.9854 |
| `lag_1h` self-leakage | Raw CSV me 7,629 duplicate timestamps — duplicate row ka `lag_1h` = uska apna target | Dedupe per hour + hourly reindex + ffill | Importances sane: lag_1h 47.9%, lag_168h 31.2% |
| `/health` → `database: "disconnected"` | SQLAlchemy 2.x me `db.execute("SELECT 1")` string nahi chalta | `text("SELECT 1")` wrap kiya | Returns `"connected"` |
| `POST /predict` → 500 `KeyError: 'Junction'` | purana prediction.py naya model bundle (dict) + purana schema (Junction/Vehicles) expect karta tha | `prediction.py` rewritten: bundle load, 22 features, weather defaults, recursive multi-step, naive fallback | Returns predictions for 1h–24h |
| Time-window mismatch (48h me 51 rows) | Seed timestamps local time pe the, filters `datetime.utcnow()` (UTC) use karte the; `utcnow()` Python 3.14 me deprecated hai bhi | `datetime.now()` (local) everywhere + explicit `timestamp=` on inserts | 48h window → 48 rows |

---

## K. Next Action

**✅ Just Completed (2026-10-23): Step 14 — error handling + tests**
- `backend/tests/` me 18 tests (API + prediction service), sab pass
- `hours_ahead` 1–24 validate hota hai, query params (`hours`, `limit`) bounded, invalid/empty image → 400, detection model failure → 500, prediction failure → 503
- Frontend bugs fixed: detection congestion CSS class (missing template literal) + "Latest Prediction" confidence ab API response se aata hai (`predictions` table me confidence column nahi hai)
- `npm run build` pass

**🎯 Immediate Next Task:** **User se Dataset A (Vehicle Detection) ka path chahiye**

**Reason:** Traffic prediction side complete ho gaya hai (Steps 3, 8, 9 verified + prediction API end-to-end tested + Step 14 tests). Ab Steps 4-7 (vehicle detection pipeline, sample images, video counting, timestamped counts) ke liye **Dataset A** chahiye: ~4,462 train images + 1,123 test images + XML annotations wala folder.

**Action Required from User:**
Batayein **Dataset A (vehicle images + XML annotations) ka exact path** — jaise:
```bash
# Ye commands chala ke bata sakte hain:
ls ~/Downloads | head -30
mdfind -name "Annotation" | head        # XML folder dhoondhne ke liye
mdfind "kitemtype" | head               # VOC XML files
```

**Alternative (agar Dataset A nahi milta):**
1. **COCO-format pre-trained YOLO** se demo chala sakte hain (`yolov8n.pt`, ~6 MB download — bina custom training ke cars/persons detect honge), ya
2. **Step 15** (README + demo script + screenshots/docs) kar sakte hain — Dataset A ki zaroorat nahi

**Abhi tak sab verified hai:**
- ✅ Model trained: RF Test MAE=153.51, R²=0.9854 (Section H me details)
- ✅ DB seeded: 720 contiguous hourly rows (`scripts/seed_db.py`)
- ✅ API tested earlier: `/health`, `/predict` (1h/6h/12h/24h), `/logs`, `/stats`, `/congestion` — backend se
- ✅ Phase 1 frontend tested standalone with mock data; no API proxy required