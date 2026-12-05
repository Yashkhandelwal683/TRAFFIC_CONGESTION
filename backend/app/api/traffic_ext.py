"""Observation-based traffic, forecast and metric endpoints.

These routes sit beside (not on top of) the SADG `/api/ml/*` analytics API.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import CongestionRecord, VehicleObservation
from app.services import ml_state
from app.services.observation_forecast import forecast_for_road
from app.services.video_store import congestion_to_dict, observation_to_dict

traffic_router = APIRouter(prefix="/api/traffic", tags=["traffic-observations"])
forecast_router = APIRouter(prefix="/api/forecast", tags=["traffic-observations"])
metrics_router = APIRouter(prefix="/api/ml", tags=["traffic-ml"])


@traffic_router.get("/current")
def current_traffic(
    road_id: str = Query(default="road-1", max_length=50),
    db: Session = Depends(get_db),
):
    latest = (
        db.query(VehicleObservation.window_start)
        .filter(VehicleObservation.road_id == road_id, VehicleObservation.window_start.isnot(None))
        .order_by(VehicleObservation.window_start.desc())
        .first()
    )
    if latest is None:
        return {"road_id": road_id, "available": False, "reason": "No saved observations for this road"}

    window_start = latest[0]
    rows = (
        db.query(VehicleObservation)
        .filter(VehicleObservation.road_id == road_id, VehicleObservation.window_start == window_start)
        .all()
    )
    total = sum(row.vehicle_count for row in rows)
    by_class: dict[str, int] = {}
    by_lane: dict[str, int] = {}
    by_direction: dict[str, int] = {}
    for row in rows:
        by_class[row.vehicle_type] = by_class.get(row.vehicle_type, 0) + row.vehicle_count
        by_lane[str(row.lane_id)] = by_lane.get(str(row.lane_id), 0) + row.vehicle_count
        by_direction[row.direction] = by_direction.get(row.direction, 0) + row.vehicle_count

    congestion = (
        db.query(CongestionRecord)
        .filter(CongestionRecord.road_id == road_id, CongestionRecord.lane_id.is_(None))
        .order_by(CongestionRecord.window_start.desc(), CongestionRecord.id.desc())
        .first()
    )
    return {
        "road_id": road_id,
        "available": True,
        "window_start": window_start.isoformat() if window_start else None,
        "total_count": total,
        "counts_by_class": by_class,
        "counts_by_lane": by_lane,
        "counts_by_direction": by_direction,
        "job_ids": sorted({row.job_id for row in rows}),
        "congestion": congestion_to_dict(congestion) if congestion else None,
    }


@traffic_router.get("/history")
def observation_history(
    road_id: str | None = Query(default=None, max_length=50),
    job_id: int | None = Query(default=None, ge=1),
    vehicle_type: str | None = Query(default=None, max_length=30),
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    query = db.query(VehicleObservation)
    if road_id:
        query = query.filter(VehicleObservation.road_id == road_id)
    if job_id is not None:
        query = query.filter(VehicleObservation.job_id == job_id)
    if vehicle_type:
        query = query.filter(VehicleObservation.vehicle_type == vehicle_type)
    total = query.count()
    rows = (
        query.order_by(VehicleObservation.window_start.desc(), VehicleObservation.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "rows": [observation_to_dict(row) for row in rows],
    }


@traffic_router.get("/congestion")
def congestion_history(
    road_id: str | None = Query(default=None, max_length=50),
    lane_id: int | None = Query(default=None, ge=0),
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    query = db.query(CongestionRecord)
    if road_id:
        query = query.filter(CongestionRecord.road_id == road_id)
    if lane_id is not None:
        query = query.filter(CongestionRecord.lane_id == lane_id)
    total = query.count()
    rows = (
        query.order_by(CongestionRecord.window_start.desc(), CongestionRecord.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "rows": [congestion_to_dict(row) for row in rows],
    }


@forecast_router.get("")
def forecast(
    road_id: str = Query(default="road-1", max_length=50),
    horizon: int = Query(default=3, ge=1, le=12),
    job_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
):
    return forecast_for_road(db, road_id, horizon=horizon, job_id=job_id)


@metrics_router.get("/metrics")
def model_metrics():
    info = ml_state.info()
    return {
        "model": info["model"],
        "thresholds": info["thresholds"],
        "dataset": info["dataset"],
        "feature_blocks": info["feature_blocks"],
        "note": (
            "Metrics come from the persisted SADG metadata.json. Camera detection counts are "
            "a separate subsystem and do not alter these metrics."
        ),
    }
