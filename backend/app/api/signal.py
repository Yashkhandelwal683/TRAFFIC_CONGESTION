"""Advisory signal timing simulation endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import SignalSimulation
from app.services import signal_sim

router = APIRouter(prefix="/api/signal", tags=["signal-simulation"])


class Approach(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    vehicle_count: int = Field(default=0, ge=0)


class SimulationRequest(BaseModel):
    approaches: list[Approach] = Field(min_length=1, max_length=12)
    cycle_seconds: float = Field(default=90, ge=30, le=240)
    lost_time_seconds: float = Field(default=12, ge=0, le=120)
    min_green_seconds: float = Field(default=8, ge=1, le=120)
    max_green_seconds: float = Field(default=90, ge=1, le=240)
    road_id: str = Field(default="road-1", max_length=50)
    job_id: int | None = None
    save: bool = True


def _serialize(row: SignalSimulation) -> dict:
    return {
        "id": row.id,
        "job_id": row.job_id,
        "road_id": row.road_id,
        "approach": row.approach,
        "vehicle_count": row.vehicle_count,
        "green_seconds": row.green_seconds,
        "cycle_seconds": row.cycle_seconds,
        "baseline_green_seconds": row.baseline_green_seconds,
        "baseline_cycle_seconds": row.baseline_cycle_seconds,
        "explanation": row.explanation,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


@router.post("/simulate")
def simulate(body: SimulationRequest, db: Session = Depends(get_db)):
    try:
        result = signal_sim.simulate(
            [approach.model_dump() for approach in body.approaches],
            cycle_seconds=body.cycle_seconds,
            lost_time_seconds=body.lost_time_seconds,
            min_green_seconds=body.min_green_seconds,
            max_green_seconds=body.max_green_seconds,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    saved_ids: list[int] = []
    if body.save:
        for row in result["after"]["allocation"]:
            record = SignalSimulation(
                job_id=body.job_id,
                road_id=body.road_id,
                approach=row["approach"],
                vehicle_count=row["vehicle_count"],
                green_seconds=row["recommended_green_seconds"],
                cycle_seconds=result["cycle_seconds"],
                baseline_green_seconds=row["baseline_green_seconds"],
                baseline_cycle_seconds=result["cycle_seconds"],
                explanation=row["explanation"],
            )
            db.add(record)
            db.flush()
            saved_ids.append(record.id)
        db.commit()

    return {**result, "saved_ids": saved_ids}


@router.get("/latest")
def latest_simulations(
    road_id: str | None = Query(default=None, max_length=50),
    limit: int = Query(default=20, ge=1, le=200),
    db: Session = Depends(get_db),
):
    query = db.query(SignalSimulation)
    if road_id:
        query = query.filter(SignalSimulation.road_id == road_id)
    rows = query.order_by(SignalSimulation.created_at.desc(), SignalSimulation.id.desc()).limit(limit).all()
    return {"rows": [_serialize(row) for row in rows]}
