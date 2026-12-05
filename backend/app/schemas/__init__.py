from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, List

class TrafficLogBase(BaseModel):
    junction: str = Field(..., max_length=50)
    vehicle_count: int = Field(..., ge=0)
    congestion_level: str = Field(..., pattern="^(low|medium|high)$")
    source: str = Field(..., pattern="^(detection|manual|csv)$")
    extra_data: Optional[str] = None

class TrafficLogCreate(TrafficLogBase):
    pass

class TrafficLogResponse(TrafficLogBase):
    id: int
    timestamp: datetime

    class Config:
        from_attributes = True

class PredictionLogBase(BaseModel):
    junction: str = Field(..., max_length=50)
    predicted_vehicles: float = Field(..., ge=0)
    prediction_horizon_hours: int = Field(..., ge=1)
    model_version: str

class PredictionLogCreate(PredictionLogBase):
    pass

class PredictionLogResponse(PredictionLogBase):
    id: int
    timestamp: datetime
    actual_vehicles: Optional[int] = None

    class Config:
        from_attributes = True

class HealthResponse(BaseModel):
    status: str
    version: str
    database: str

class VehicleDetectionRequest(BaseModel):
    image_base64: str

class VehicleDetectionResponse(BaseModel):
    vehicle_count: int
    detections: List[dict]
    congestion_level: str

class TrafficPredictionRequest(BaseModel):
    junction: str = Field(..., max_length=50)
    hours_ahead: int = Field(1, ge=1, le=24)

class TrafficPredictionResponse(BaseModel):
    junction: str
    predicted_vehicles: float
    hours_ahead: int
    confidence: float