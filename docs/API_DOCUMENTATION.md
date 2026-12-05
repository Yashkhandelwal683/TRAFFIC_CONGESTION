# API DOCUMENTATION

Base URL: `http://localhost:8000` · Interactive docs: `http://localhost:8000/docs`

All new endpoints are **additive**. Existing `/api/v1/traffic/*` and `/api/ml/*`
behaviour is preserved. JSON timestamps are ISO-8601 strings.

## Health

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Process health + configured version |

## Image detection (`/api/vision`)

Model: `yolov8n.pt` (COCO pretrained) through Ultralytics. Vehicle classes
mapped: `car`, `motorcycle`, `bus`, `truck`. Custom Dataset A weights are
**not** present, so no custom accuracy is claimed.

### `GET /api/vision/status`

Returns detector metadata without loading weights.

```json
{
  "loaded": false,
  "weights": "yolov8n.pt",
  "fallback": "yolov8n.pt (COCO pretrained)",
  "custom_dataset_available": false,
  "classes": ["car", "motorcycle", "bus", "truck"],
  "note": "Dataset A ... not present ..."
}
```

### `POST /api/vision/detect`

Multipart upload. Fields:

| Field | Type | Required | Default |
|---|---|---|---|
| `file` | image (`image/*`) | yes | — |
| `confidence` | float 0.05–0.95 | no | 0.35 |

Response:

```json
{
  "width": 810,
  "height": 1080,
  "counts": {"car": 0, "motorcycle": 0, "bus": 1, "truck": 0, "total": 1},
  "detections": [
    {
      "class": "bus",
      "class_id": 5,
      "confidence": 0.8734,
      "bbox": [10.2, 220.9, 790.1, 1055.4],
      "center": [400.1, 638.1]
    }
  ],
  "preview_base64": "data:image/jpeg;base64,...",
  "model": {"loaded": true, "...": "..."}
}
```

Errors: `400` empty/invalid image or non-image content type; `503` model
weights cannot be loaded.

### `POST /api/vision/detect/base64`

```json
{"image_base64": "data:image/jpeg;base64,...", "confidence": 0.35}
```

Same response as multipart. `400` for invalid base64 or invalid image.

### Legacy compatibility

`POST /api/v1/traffic/detect/upload` is an alias of `/api/vision/detect`.
The older `/api/v1/traffic/detect` endpoint also remains unchanged.

## Video upload, tracking and line counting (`/api/video`)

Processing runs in a FastAPI background task. Poll `/status/{id}` or call
`/result` after completion.

### `POST /api/video/upload`

Multipart form. Max upload size: **500 MB**. Allowed extensions:
`.mp4`, `.avi`, `.mov`, `.mkv`, `.webm`, `.m4v`.

| Field | Type | Required | Default | Validation |
|---|---|---|---|---|
| `file` | video | yes | — | extension + content type |
| `road_id` | string | no | `road-1` | trimmed to 50 chars |
| `lane_count` | int | no | 3 | 1–12 |
| `line_orientation` | string | no | `horizontal` | `horizontal` or `vertical` |
| `line_position` | float | no | 0.5 | 0–1 |
| `capacity_per_interval` | int | no | 120 | ≥ 1 |
| `interval_seconds` | int | no | 60 | 1–3600 |
| `frame_stride` | int | no | 1 | 1–60 |
| `process` | bool | no | true | false stores the job only |

Response is the job object plus `"processing_scheduled": true`:

```json
{
  "id": 1,
  "filename": "clip.mp4",
  "status": "queued",
  "road_id": "road-1",
  "config": {
    "lane_count": 2,
    "line_orientation": "horizontal",
    "line_position": 0.5,
    "capacity_per_interval": 120,
    "interval_seconds": 60,
    "frame_stride": 1
  },
  "fps": null,
  "frame_count": null,
  "processed_frames": 0,
  "total_vehicles": 0,
  "summary": null,
  "error": null,
  "preview_url": null,
  "output_url": null,
  "processing_scheduled": true
}
```

Errors: `400` bad extension/content type/empty file; `413` > 500 MB;
`422` out-of-range form values.

### `GET /api/video/jobs`

Query: `status` (queued|processing|completed|failed), `limit` 1–200
(default 30), `offset` ≥ 0. Returns `{total, limit, offset, jobs[]}`.

### `GET /api/video/status/{job_id}`

Returns the job object. `404` if unknown.

### `GET /api/video/{job_id}/result`

Query: `crossing_limit` 1–1000 (default 200). Returns:

```json
{
  "job": { "...": "..." },
  "crossings": [
    {
      "id": 1, "job_id": 1, "track_id": 3, "vehicle_type": "bus",
      "confidence": 0.8639, "direction": "towards_bottom",
      "lane_id": 1, "frame_index": 14, "timestamp_seconds": 1.4,
      "center_x": 321.7, "center_y": 335.8
    }
  ],
  "observations": [{"window_start": "...", "vehicle_count": 1, "total_count": 1, "...": "..."}],
  "congestion": [{"congestion_level": "low", "density_ratio": 0.2, "reason": "...", "...": "..."}],
  "forecast": {"method": "weighted_moving_average_with_linear_trend", "advisory": true, "predictions": []},
  "signal": {"method": "demand_weighted_green_allocation", "advisory": true, "...": "..."}
}
```

`signal` is `null` when the job has no lane counts. `forecast` is always an
advisory object and may report `insufficient_history`.

### Paginated child resources

| Method | Path | Query |
|---|---|---|
| GET | `/api/video/{id}/crossings` | `limit` 1–1000 (200), `offset` ≥ 0 |
| GET | `/api/video/{id}/observations` | `limit` 1–1000 (300), `offset` ≥ 0 |

Both return `{job_id, total, limit, offset, rows[]}` and `404` for unknown jobs.

### Files

| Method | Path | Returns |
|---|---|---|
| GET | `/api/video/{id}/preview` | JPEG annotated preview (first processed frame) |
| GET | `/api/video/{id}/output` | MP4 annotated output video |

`404` if no file exists; `403` if a stored path escapes the upload/processed
directories.

### `POST /api/video/{id}/reprocess`

Re-queues an existing uploaded job. `409` if it is already processing or the
original upload is gone. `404` if unknown.

### `DELETE /api/video/{id}`

Deletes the job, its crossings, observations, congestion records, signal rows
and its stored files. `409` while processing; `404` if unknown. Existing
`traffic_logs` / `prediction_logs` are untouched.

## Observation-based traffic (`/api/traffic`)

These endpoints read the **new camera-observation tables**, not the SADG
dataset. They coexist with the legacy `/api/v1/traffic/*` router.

### `GET /api/traffic/current`

Query: `road_id` (default `road-1`). Returns the latest observation window,
class/lane/direction counts and the latest road-level congestion row. If no
observations exist:

```json
{"road_id": "road-1", "available": false, "reason": "No saved observations for this road"}
```

### `GET /api/traffic/history`

Query: `road_id`, `job_id`, `vehicle_type`, `limit` 1–1000 (100), `offset`.
Returns paginated `vehicle_observations`.

### `GET /api/traffic/congestion`

Query: `road_id`, `lane_id`, `limit` 1–500 (50), `offset`.
Returns paginated `congestion_records` newest first.

## Forecasting bridge (`/api/forecast`)

### `GET /api/forecast`

Query: `road_id` (default `road-1`), `horizon` 1–12 (3), `job_id` optional.

Method: weighted moving average of the last three intervals plus a linear
trend over the last six. This is **advisory**, not a trained 15/30-minute
model. Accuracy is not claimed without a long labelled observation history.

```json
{
  "method": "weighted_moving_average_with_linear_trend",
  "advisory": true,
  "window_seconds": 60,
  "history": [1, 2, 3],
  "baseline_next": 3,
  "last_weighted_average": 2.5,
  "trend_slope_per_interval": 1.0,
  "trend": "rising",
  "predictions": [
    {"step": 1, "window_start_offset_seconds": 60, "predicted_count": 3.5}
  ],
  "history_points": [{"window_start": "...", "count": 1}],
  "road_id": "road-1",
  "job_id": 1
}
```

Empty history returns `method: "insufficient_history"` and no predictions.

## ML metrics (`/api/ml`)

### `GET /api/ml/metrics`

Reads the persisted SADG metadata and returns `model`, `thresholds`,
`dataset`, `feature_blocks` and a note that camera counts do not alter the
SADG metrics. Existing `/api/ml/info`, `/summary`, `/analytics`, `/history`,
`/samples`, `/predict` and `/model-info` are unchanged.

## Signal simulation (`/api/signal`)

Advisory only: **no real traffic-light controller is actuated.**

### `POST /api/signal/simulate`

```json
{
  "approaches": [
    {"name": "north", "vehicle_count": 50},
    {"name": "south", "vehicle_count": 10}
  ],
  "cycle_seconds": 90,
  "lost_time_seconds": 12,
  "min_green_seconds": 8,
  "max_green_seconds": 90,
  "road_id": "road-1",
  "job_id": null,
  "save": true
}
```

Validation: 1–12 approaches, count ≥ 0, cycle 30–240, lost time 0–120,
min green 1–120, max green 1–240. Sum of recommended greens never exceeds
`cycle_seconds - lost_time_seconds`; bounds are clamped with a proportional
normalisation pass.

Response includes `before` (equal split), `after` (demand-weighted),
`effective_green_seconds`, per-approach `demand_share`,
`recommended_green_seconds`, `change_seconds`, `explanation`, `saved_ids`
and `"advisory": true`.

### `GET /api/signal/latest`

Query: `road_id`, `limit` 1–200 (20). Returns saved signal rows newest first.

## Legacy endpoints retained

| Method | Path | Notes |
|---|---|---|
| POST | `/api/v1/traffic/detect` | Legacy image/detection flow |
| POST | `/api/v1/traffic/log` | Insert `traffic_logs` |
| GET | `/api/v1/traffic/logs` | List `traffic_logs` |
| POST | `/api/v1/traffic/predict` | Legacy Metro RandomForest prediction |
| GET | `/api/v1/traffic/predictions/{junction}` | Prediction history |
| GET | `/api/v1/traffic/congestion/{junction}` | Legacy congestion summary |
| GET | `/api/v1/traffic/stats/{junction}` | Legacy junction stats |
| GET | `/api/ml/*` | SADG dataset analytics + HistGradientBoosting prediction |

## Error format

FastAPI standard:

```json
{"detail": "Human-readable reason"}
```

Common status codes: `400` invalid input/file, `403` unsafe file path,
`404` unknown job/resource, `409` conflicting job state, `413` upload too
large, `422` validation error, `503` model/weights unavailable.
