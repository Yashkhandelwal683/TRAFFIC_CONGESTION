# Demo Walkthrough

A 6–8 minute presentation using only what is implemented and verified.
Status: 2026-11-14.

## Before the demo

One-port mode (backend serves the built frontend):

```bash
npm run dev        # http://localhost:8000
```

Hot-reload mode (optional):

```bash
# Terminal 1
cd backend && ./venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000

# Terminal 2
cd frontend && npm run dev -- --host 0.0.0.0 --port 5173
```

Open http://localhost:8000 (or :5173) and confirm the backend is online.

```bash
curl http://localhost:8000/health
# {"status":"healthy","version":"1.0.0","database":"connected"}
```

The SQLite database already contains the seeded history. Do **not** reset it
during the demo. A pre-change backup is at
`data/processed/backups/traffic_db_pre_features_20261114_115244.bak`.

---

## 1. Dashboard and analytics (1–2 min)

- `/` — SADG dataset summary: row counts, average traffic index, congestion
  distribution, per-sensor latest status.
- `/analytics` — sequence trend, hour-of-day pattern, best/worst locations,
  partition and location filters.
- `/dataset` — dataset identity, feature taxonomy, train/test partitions,
  thresholds and honesty statistics.
- `/model` — persisted training metrics and thresholds from
  `training_report.json` / `metadata.json`.

Talking point: the target is a **normalized traffic index (0–1)**, not an
absolute vehicle count. Numbers are served from the real CSV + model artifact,
not hard-coded in the UI.

---

## 2. Prediction playground (1–2 min)

Go to `/prediction`:

1. Pick a real train/test window from `/api/ml/samples`.
2. Optionally override one of `feature_0..9` (the 10 most recent readings).
3. Predict the next 15-minute index.

Explain:

- Active model: **HistGradientBoostingRegressor** with chronological
  validation, test MAE 0.024485 / RMSE 0.036135 / R² 0.96877.
- Congestion buckets use train-target quantiles P25/P60/P85.
- Only the ten lag features can be overridden; other columns are window
  constants or dataset-owned context flags.
- The legacy Metro RandomForest endpoint `/api/v1/traffic/predict` still
  exists but is a separate pipeline and is not the dashboard model.

---

## 3. Map and history (1 min)

- `/map` — schematic 6×6 grid of the 36 sensors. The dataset ships **no GPS
  coordinates**, so this is explicitly not a geographic map.
- `/history` — server-filtered, ordered, paginated observation log from
  `/api/ml/history`.

---

## 4. Video Analysis (2–3 min)

Go to `/video`.

### Still image

1. Upload a traffic image and click **Detect vehicles**.
2. Show the annotated preview, four class counts and per-detection rows
   (class, confidence, box).
3. Be explicit: the detector is **COCO-pretrained YOLOv8n**, not a custom
   Dataset A model. No custom mAP/precision/recall is claimed.

Verified example: the public Ultralytics bus sample returned `bus: 1` at
confidence `0.8734`.

### Recorded video

1. Upload a short clip.
2. Set road id, lane count, line orientation/position, capacity per interval,
   interval seconds and frame stride.
3. Show the job status, annotated preview, counts by class/lane/direction,
   line crossings with track ids, stored observations, congestion reason,
   advisory forecast and signal allocation.
4. Point out the annotated output-video link.

Explain the pipeline: YOLO detection → ByteTrack ids → virtual-line crossing
(one per track) → interval aggregation → capacity-ratio congestion →
advisory forecast/signal.

Verified example: a 36-frame moving-bus clip completed with 36/36 frames, one
bus, track id 3, one `towards_bottom` crossing in lane 1 at frame 14, one
observation and two congestion rows.

> Camera counts are actual vehicles; SADG values are normalized indices. The
> two subsystems are deliberately separate and never mixed.

---

## 5. Tests (1 min)

```bash
cd backend
./venv/bin/python -m pytest tests -q -p no:warnings
```

Expected: **36 passed** (~12 s warm; first cold run is slower because YOLO
weights load). The suite covers the original 19 tests plus line counter,
congestion, forecast, signal, vision API, video pipeline/persistence and
error cases.

```bash
npm run build     # expected: success, 2309 modules
```

---

## 6. Honest limitations slide

- Dataset A (annotated vehicle images/XML) is missing; no custom detector was
  trained.
- No live RTSP camera, no live GPS, no weather feed and no real signal control.
- Detection uses COCO `yolov8n.pt`; real inference was verified on one sample
  image and one synthetic clip, not a labelled traffic-video benchmark.
- Camera forecast and signal allocation are labelled **advisory heuristics**,
  not calibrated models or hardware actuation.
- Multi-vehicle occlusion, night, rain and camera shake are not benchmarked.
- SADG train/test are disjoint time blocks; metrics may not represent future
  deployment drift.
- Legacy Metro RandomForest and SADG HistGradientBoosting are separate
  pipelines with different targets.

---

## Likely questions

**Why two models?**
They answer different questions on different datasets. The legacy Metro
RandomForest predicts hourly absolute vehicle counts; the active SADG
HistGradientBoosting predicts a normalized 15-minute traffic index. They are
kept separate to avoid mixing targets.

**Why is R² high?**
Lagged traffic volume is highly informative, and the split is chronological,
so there is no random leakage.

**Why not claim custom detection accuracy?**
Dataset A is not in the workspace. Training and mAP reporting are blocked
until it is supplied.

**What would you do next?**
1. Supply Dataset A, fine-tune YOLOv8 and report mAP/precision/recall.
2. Connect a live RTSP feed and add stream health/backpressure handling.
3. Add real signal-controller integration only with a safe test rig.
4. Accumulate labelled observation history before training a calibrated
   15/30/60-minute camera-count forecaster.
