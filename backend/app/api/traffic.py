from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.schemas import (
    TrafficLogCreate, TrafficLogResponse,
    PredictionLogCreate, PredictionLogResponse,
    VehicleDetectionRequest, VehicleDetectionResponse,
    TrafficPredictionRequest, TrafficPredictionResponse
)
from app.services.detection import detection_service
from app.services.prediction import prediction_service
from app.services.database import DatabaseService

router = APIRouter(prefix="/api/v1/traffic", tags=["traffic"])

@router.post("/detect", response_model=VehicleDetectionResponse)
async def detect_vehicles(request: VehicleDetectionRequest):
    try:
        count, detections, congestion = detection_service.detect_from_base64(request.image_base64)
        return VehicleDetectionResponse(
            vehicle_count=count,
            detections=detections,
            congestion_level=congestion
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Vehicle detection failed. Check that the detection model is available."
        )

@router.post("/log", response_model=TrafficLogResponse)
async def log_traffic(log: TrafficLogCreate, db: Session = Depends(get_db)):
    service = DatabaseService(db)
    return service.create_traffic_log(log)

@router.get("/logs", response_model=List[TrafficLogResponse])
async def get_traffic_logs(
    junction: Optional[str] = Query(None, max_length=50),
    hours: int = Query(24, ge=1, le=720),
    limit: int = Query(100, ge=1, le=1000),
    db: Session = Depends(get_db)
):
    service = DatabaseService(db)
    logs = service.get_traffic_logs(junction=junction, hours=hours, limit=limit)
    return logs

@router.post("/predict", response_model=TrafficPredictionResponse)
async def predict_traffic(
    request: TrafficPredictionRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    service = DatabaseService(db)
    hist_df = service.get_traffic_logs_as_df(hours=336)

    try:
        predicted, confidence = prediction_service.predict(
            request.junction,
            request.hours_ahead,
            hist_df
        )
    except Exception:
        raise HTTPException(status_code=503, detail="Prediction service unavailable")

    pred_log = PredictionLogCreate(
        junction=request.junction,
        predicted_vehicles=predicted,
        prediction_horizon_hours=request.hours_ahead,
        model_version="v1.0-baseline"
    )
    created = service.create_prediction_log(pred_log)

    return TrafficPredictionResponse(
        junction=request.junction,
        predicted_vehicles=predicted,
        hours_ahead=request.hours_ahead,
        confidence=confidence
    )

@router.get("/predictions/{junction}", response_model=List[PredictionLogResponse])
async def get_predictions(
    junction: str,
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db)
):
    service = DatabaseService(db)
    return service.get_recent_predictions(junction, limit)

@router.get("/congestion/{junction}")
async def get_congestion_level(junction: str, db: Session = Depends(get_db)):
    service = DatabaseService(db)
    logs = service.get_traffic_logs(junction=junction, hours=24, limit=1)

    if not logs:
        return {"junction": junction, "congestion_level": "unknown", "vehicle_count": 0}

    latest = logs[0]
    return {
        "junction": junction,
        "congestion_level": latest.congestion_level,
        "vehicle_count": latest.vehicle_count,
        "timestamp": latest.timestamp
    }

@router.get("/stats/{junction}")
async def get_junction_stats(
    junction: str,
    hours: int = Query(24, ge=1, le=720),
    db: Session = Depends(get_db)
):
    service = DatabaseService(db)
    logs = service.get_traffic_logs(junction=junction, hours=hours, limit=1000)

    if not logs:
        return {"junction": junction, "message": "No data available"}

    counts = [log.vehicle_count for log in logs]
    return {
        "junction": junction,
        "period_hours": hours,
        "avg_vehicles": round(sum(counts) / len(counts), 1),
        "max_vehicles": max(counts),
        "min_vehicles": min(counts),
        "total_logs": len(logs),
        "latest_congestion": logs[0].congestion_level
    }