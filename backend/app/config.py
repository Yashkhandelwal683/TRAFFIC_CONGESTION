from pydantic_settings import BaseSettings
from typing import List
from pathlib import Path
import os

PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    app_name: str = "AI Traffic Monitoring"
    app_version: str = "1.0.0"
    debug: bool = True
    host: str = "0.0.0.0"
    port: int = 8000

    database_url: str = "sqlite:///./traffic.db"

    cors_origins: List[str] = ["http://localhost:5173", "http://localhost:3000"]

    vehicle_detection_model_path: str = "./backend/ml/vehicle_detection/weights/best.pt"
    traffic_prediction_model_path: str = "./backend/ml/traffic_prediction/model.pkl"

    vehicle_dataset_path: str = "./data/raw/vehicle_detection"
    traffic_csv_path: str = "./data/raw/traffic.csv"

    # Camera / video pipeline
    upload_dir: str = str(PROJECT_ROOT / "data" / "uploads")
    processed_dir: str = str(PROJECT_ROOT / "data" / "processed")
    yolo_weights_path: str = "yolov8n.pt"
    yolo_confidence: float = 0.35
    max_video_frames: int = 1800
    video_frame_stride: int = 1
    default_capacity_per_interval: int = 120
    default_interval_seconds: int = 60

    class Config:
        env_file = ".env"
        case_sensitive = False

settings = Settings()