# DATABASE AUDIT — SQLite `backend/traffic.db`

Audit date: 2026-11-14
Engine: SQLite 3 (SQLAlchemy)
Configured URL: `sqlite:///./traffic.db` (`backend/app/config.py`, default)
Application CWD when started via `npm run dev`: `backend/`, therefore the active file is `backend/traffic.db`.
Database size: 128 KB.

## 1. Tables discovered

```
prediction_logs
traffic_logs
```

## 2. Raw schema (verified with `.schema`)

```sql
CREATE TABLE traffic_logs (
    id INTEGER NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    junction VARCHAR(50),
    vehicle_count INTEGER,
    congestion_level VARCHAR(20),
    source VARCHAR(20),
    extra_data TEXT,
    PRIMARY KEY (id)
);
CREATE INDEX ix_traffic_logs_timestamp ON traffic_logs (timestamp);
CREATE INDEX ix_traffic_logs_junction ON traffic_logs (junction);
CREATE INDEX ix_traffic_logs_id ON traffic_logs (id);

CREATE TABLE prediction_logs (
    id INTEGER NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    junction VARCHAR(50),
    predicted_vehicles FLOAT,
    prediction_horizon_hours INTEGER,
    model_version VARCHAR(50),
    actual_vehicles INTEGER,
    PRIMARY KEY (id)
);
CREATE INDEX ix_prediction_logs_id ON prediction_logs (id);
CREATE INDEX ix_prediction_logs_junction ON prediction_logs (junction);
CREATE INDEX ix_prediction_logs_timestamp ON prediction_logs (timestamp);
```

## 3. Record counts

| Table | Rows |
|---|---|
| traffic_logs | 720 |
| prediction_logs | 13 |

## 4. traffic_logs quality

| Check | Result |
|---|---|
| Distinct sources | `csv` only |
| Timestamp range | 2026-09-23 09:00:00 to 2026-10-23 08:00:00 |
| vehicle_count range | 219 – 6728 |
| NULL vehicle_count | 0 |
| Duplicate timestamps | 0 groups |
| Congestion distribution | low 174, medium 397, high 149 |
| Seeding behaviour | `scripts/seed_db.py` deletes `source='csv'` rows then reinserts 720 rows; detection/manual rows untouched |

## 5. prediction_logs quality

| Check | Result |
|---|---|
| Junction | `1` only |
| Rows | 13 |
| predicted_vehicles range | 405.94 – 4689.15 |
| Timestamp range | 2026-10-21 07:36:47 to 2026-10-23 09:00:10 |
| actual_vehicles | not populated by current API flow |

## 6. Foreign keys and relationships

No foreign keys exist in the current schema. Existing tables are independent log tables.
New tables added by this implementation use explicit foreign keys to `video_jobs.id` (SQLite does not enforce FK by default unless `PRAGMA foreign_keys=ON`; application code still maintains integrity).

## 7. Migration safety

- `Base.metadata.create_all()` is called at startup by `init_db()`.
- This only creates missing tables/indexes; it never drops or rewrites existing data.
- No destructive migration is performed.
- A backup copy is made to `data/processed/backups/traffic_db_pre_features_<timestamp>.bak` before the new feature code is first run.

## 8. Compatibility notes

- New API routes are additive. Existing `/api/v1/traffic/*`, `/api/ml/*`, `/health` remain unchanged.
- Existing indexes and columns are preserved.
- New video/observation tables are additive and indexed by timestamp/job/road.
