# DATABASE SCHEMA — `backend/traffic.db`

Snapshot verified on 2026-11-14 after the camera-observation feature was added.
Engine: SQLite. ORM: SQLAlchemy 2.x (`backend/app/models/__init__.py`).

## Safety and migration policy

- The live database was **backed up before any change**:
  `data/processed/backups/traffic_db_pre_features_20261114_115244.bak`
- New tables were created additively with `Base.metadata.create_all()`.
- **No existing table, column, index or row was dropped or rewritten.**
- Existing data is unchanged after implementation:
  - `traffic_logs` = **720 rows**
  - `prediction_logs` = **13 rows**
  - `video_jobs` = 0, `vehicle_crossings` = 0, `vehicle_observations` = 0,
    `congestion_records` = 0, `signal_simulations` = 0 (new tables, no production jobs yet).
- Delete policy (`DELETE /api/video/{job_id}`) removes only rows owned by that
  `job_id` plus its uploaded/preview/output files. Historical
  `traffic_logs` and `prediction_logs` are never deleted.

## Tables

### Existing (unchanged): `traffic_logs`

| Column | Type | Null | Default | Index |
|---|---|---|---|---|
| `id` | INTEGER | no | autoincrement PK | PK |
| `timestamp` | DATETIME | yes | `CURRENT_TIMESTAMP` | yes |
| `junction` | VARCHAR(50) | yes | — | yes |
| `vehicle_count` | INTEGER | yes | — | — |
| `congestion_level` | VARCHAR(20) | yes | — | — |
| `source` | VARCHAR(20) | yes | — | — |
| `extra_data` | TEXT | yes | — | — |

`congestion_level` for this table keeps the legacy three-value vocabulary
(`low`, `medium`, `high`). The new observation subsystem uses four levels.

### Existing (unchanged): `prediction_logs`

| Column | Type | Null | Default | Index |
|---|---|---|---|---|
| `id` | INTEGER | no | autoincrement PK | PK |
| `timestamp` | DATETIME | yes | `CURRENT_TIMESTAMP` | yes |
| `junction` | VARCHAR(50) | yes | — | yes |
| `predicted_vehicles` | FLOAT | yes | — | — |
| `prediction_horizon_hours` | INTEGER | yes | — | — |
| `model_version` | VARCHAR(50) | yes | — | — |
| `actual_vehicles` | INTEGER | yes | — | — |

### New: `video_jobs`

One row per uploaded video and its processing configuration/result summary.

| Column | Type | Null | Default | Index |
|---|---|---|---|---|
| `id` | INTEGER | no | autoincrement PK | PK |
| `filename` | VARCHAR(255) | no | — | — |
| `stored_path` | VARCHAR(500) | yes | — | — |
| `preview_path` | VARCHAR(500) | yes | — | — |
| `output_path` | VARCHAR(500) | yes | — | — |
| `status` | VARCHAR(20) | no | `queued` | yes |
| `road_id` | VARCHAR(50) | no | `road-1` | yes |
| `lane_count` | INTEGER | no | 3 | — |
| `line_orientation` | VARCHAR(20) | no | `horizontal` | — |
| `line_position` | FLOAT | no | 0.5 | — |
| `capacity_per_interval` | INTEGER | no | 120 | — |
| `interval_seconds` | INTEGER | no | 60 | — |
| `frame_stride` | INTEGER | no | 1 | — |
| `fps` | FLOAT | yes | — | — |
| `frame_count` | INTEGER | yes | — | — |
| `duration_seconds` | FLOAT | yes | — | — |
| `processed_frames` | INTEGER | no | 0 | — |
| `total_vehicles` | INTEGER | no | 0 | — |
| `summary_json` | TEXT | yes | — | — |
| `error` | TEXT | yes | — | — |
| `created_at` | DATETIME | yes | `CURRENT_TIMESTAMP` | yes |
| `updated_at` | DATETIME | yes | `CURRENT_TIMESTAMP` (on update) | — |
| `finished_at` | DATETIME | yes | — | — |

`status` values: `queued`, `processing`, `completed`, `failed`.

### New: `vehicle_crossings`

One row per confirmed virtual-line crossing. `UNIQUE`-like behaviour is
enforced in application code (one crossing per `job_id` + `track_id` side
transition), because SQLite/SQLAlchemy track ids may be reused across jobs.

| Column | Type | Null | Default | Index |
|---|---|---|---|---|
| `id` | INTEGER | no | autoincrement PK | PK |
| `job_id` | INTEGER | no | FK → `video_jobs.id` | yes |
| `track_id` | INTEGER | yes | — | yes |
| `vehicle_type` | VARCHAR(30) | no | — | — |
| `confidence` | FLOAT | yes | — | — |
| `direction` | VARCHAR(30) | no | — | yes |
| `lane_id` | INTEGER | yes | — | yes |
| `frame_index` | INTEGER | yes | — | — |
| `timestamp_seconds` | FLOAT | yes | — | yes |
| `center_x` | FLOAT | yes | — | — |
| `center_y` | FLOAT | yes | — | — |
| `created_at` | DATETIME | yes | `CURRENT_TIMESTAMP` | — |

`direction`: `towards_bottom` / `towards_top` for a horizontal line,
`left_to_right` / `right_to_left` for a vertical line.
`lane_id` is 0-based and derived from the vehicle centre coordinate.

### New: `vehicle_observations`

Aggregated counts per road / lane / vehicle type / direction / time window.
These are the rows used by the observation-based traffic API and forecast.

| Column | Type | Null | Default | Index |
|---|---|---|---|---|
| `id` | INTEGER | no | autoincrement PK | PK |
| `job_id` | INTEGER | no | FK → `video_jobs.id` | yes |
| `road_id` | VARCHAR(50) | no | — | yes |
| `lane_id` | INTEGER | yes | — | yes |
| `vehicle_type` | VARCHAR(30) | no | — | — |
| `direction` | VARCHAR(30) | no | — | — |
| `vehicle_count` | INTEGER | no | 0 | — |
| `total_count` | INTEGER | no | 0 | — |
| `window_start` | DATETIME | yes | — | yes |
| `window_seconds` | INTEGER | no | 60 | — |
| `created_at` | DATETIME | yes | `CURRENT_TIMESTAMP` | — |

`vehicle_count` is the count for this type/direction/lane bucket;
`total_count` is the interval total across all buckets.

### New: `congestion_records`

Capacity-ratio classification snapshots. `lane_id IS NULL` means the row is
road-level; a non-null `lane_id` is a per-lane row.

| Column | Type | Null | Default | Index |
|---|---|---|---|---|
| `id` | INTEGER | no | autoincrement PK | PK |
| `job_id` | INTEGER | yes | FK → `video_jobs.id` | yes |
| `road_id` | VARCHAR(50) | no | — | yes |
| `lane_id` | INTEGER | yes | — | yes |
| `total_count` | INTEGER | no | 0 | — |
| `capacity` | INTEGER | no | 120 | — |
| `density_ratio` | FLOAT | no | 0.0 | — |
| `congestion_level` | VARCHAR(20) | no | — | yes |
| `reason` | TEXT | no | — | — |
| `window_start` | DATETIME | yes | — | yes |
| `created_at` | DATETIME | yes | `CURRENT_TIMESTAMP` | yes |

`congestion_level`: `low`, `moderate`, `high`, `severe`.
Thresholds: low `< 0.35`, moderate `< 0.65`, high `< 0.85`, severe `>= 0.85`.

### New: `signal_simulations`

Advisory green-time rows saved by `POST /api/signal/simulate` or by
`DELETE`-safe job cleanup. This table **does not** control real hardware.

| Column | Type | Null | Default | Index |
|---|---|---|---|---|
| `id` | INTEGER | no | autoincrement PK | PK |
| `job_id` | INTEGER | yes | FK → `video_jobs.id` | yes |
| `road_id` | VARCHAR(50) | no | — | yes |
| `approach` | VARCHAR(80) | no | — | — |
| `vehicle_count` | INTEGER | no | 0 | — |
| `green_seconds` | FLOAT | no | 0.0 | — |
| `cycle_seconds` | FLOAT | no | 0.0 | — |
| `baseline_green_seconds` | FLOAT | no | 0.0 | — |
| `baseline_cycle_seconds` | FLOAT | no | 0.0 | — |
| `explanation` | TEXT | no | — | — |
| `created_at` | DATETIME | yes | `CURRENT_TIMESTAMP` | yes |

## Relationships

```
video_jobs 1───* vehicle_crossings
video_jobs 1───* vehicle_observations
video_jobs 1───* congestion_records
video_jobs 1───* signal_simulations
```

Foreign keys are declared in the ORM. SQLite foreign-key enforcement is
left at the connection default; the application deletes children explicitly
before deleting a `video_jobs` row.

## Verified indexes

Existing:
`ix_traffic_logs_id`, `ix_traffic_logs_timestamp`, `ix_traffic_logs_junction`,
`ix_prediction_logs_id`, `ix_prediction_logs_timestamp`, `ix_prediction_logs_junction`.

New:
`ix_video_jobs_status`, `ix_video_jobs_road_id`, `ix_video_jobs_created_at`,
`ix_vehicle_crossings_job_id`, `ix_vehicle_crossings_track_id`,
`ix_vehicle_crossings_direction`, `ix_vehicle_crossings_lane_id`,
`ix_vehicle_crossings_timestamp_seconds`,
`ix_vehicle_observations_job_id`, `ix_vehicle_observations_road_id`,
`ix_vehicle_observations_lane_id`, `ix_vehicle_observations_window_start`,
`ix_congestion_records_job_id`, `ix_congestion_records_road_id`,
`ix_congestion_records_lane_id`, `ix_congestion_records_congestion_level`,
`ix_congestion_records_window_start`, `ix_congestion_records_created_at`,
`ix_signal_simulations_job_id`, `ix_signal_simulations_road_id`,
`ix_signal_simulations_created_at`.

## Verification commands

```bash
cd backend
./venv/bin/python - <<'PY'
import sqlite3
con = sqlite3.connect('traffic.db')
print([r[0] for r in con.execute("select name from sqlite_master where type='table' order by name")])
for t in ('traffic_logs','prediction_logs','video_jobs','vehicle_crossings',
          'vehicle_observations','congestion_records','signal_simulations'):
    print(t, con.execute(f'select count(*) from {t}').fetchone()[0])
PY
```
