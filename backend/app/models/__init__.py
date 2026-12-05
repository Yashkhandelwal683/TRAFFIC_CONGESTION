from sqlalchemy import Column, ForeignKey, Integer, String, DateTime, Float, Text
from sqlalchemy.sql import func
from app.database import Base

class TrafficLog(Base):
    __tablename__ = "traffic_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    junction = Column(String(50), index=True)
    vehicle_count = Column(Integer)
    congestion_level = Column(String(20))  # low, medium, high
    source = Column(String(20))  # detection, manual, csv
    extra_data = Column(Text, nullable=True)

class PredictionLog(Base):
    __tablename__ = "prediction_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    junction = Column(String(50), index=True)
    predicted_vehicles = Column(Float)
    prediction_horizon_hours = Column(Integer)
    model_version = Column(String(50))
    actual_vehicles = Column(Integer, nullable=True)

class VideoJob(Base):
    __tablename__ = "video_jobs"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    stored_path = Column(String(500), nullable=True)
    preview_path = Column(String(500), nullable=True)
    output_path = Column(String(500), nullable=True)
    status = Column(String(20), nullable=False, default="queued", index=True)
    road_id = Column(String(50), nullable=False, default="road-1", index=True)
    lane_count = Column(Integer, nullable=False, default=3)
    line_orientation = Column(String(20), nullable=False, default="horizontal")
    line_position = Column(Float, nullable=False, default=0.5)
    capacity_per_interval = Column(Integer, nullable=False, default=120)
    interval_seconds = Column(Integer, nullable=False, default=60)
    frame_stride = Column(Integer, nullable=False, default=1)
    fps = Column(Float, nullable=True)
    frame_count = Column(Integer, nullable=True)
    duration_seconds = Column(Float, nullable=True)
    processed_frames = Column(Integer, nullable=False, default=0)
    total_vehicles = Column(Integer, nullable=False, default=0)
    summary_json = Column(Text, nullable=True)
    error = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    finished_at = Column(DateTime(timezone=True), nullable=True)


class VehicleCrossing(Base):
    __tablename__ = "vehicle_crossings"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("video_jobs.id"), nullable=False, index=True)
    track_id = Column(Integer, nullable=True, index=True)
    vehicle_type = Column(String(30), nullable=False)
    confidence = Column(Float, nullable=True)
    direction = Column(String(30), nullable=False, index=True)
    lane_id = Column(Integer, nullable=True, index=True)
    frame_index = Column(Integer, nullable=True)
    timestamp_seconds = Column(Float, nullable=True, index=True)
    center_x = Column(Float, nullable=True)
    center_y = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class VehicleObservation(Base):
    __tablename__ = "vehicle_observations"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("video_jobs.id"), nullable=False, index=True)
    road_id = Column(String(50), nullable=False, index=True)
    lane_id = Column(Integer, nullable=True, index=True)
    vehicle_type = Column(String(30), nullable=False)
    direction = Column(String(30), nullable=False)
    vehicle_count = Column(Integer, nullable=False, default=0)
    total_count = Column(Integer, nullable=False, default=0)
    window_start = Column(DateTime(timezone=True), nullable=True, index=True)
    window_seconds = Column(Integer, nullable=False, default=60)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class CongestionRecord(Base):
    __tablename__ = "congestion_records"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("video_jobs.id"), nullable=True, index=True)
    road_id = Column(String(50), nullable=False, index=True)
    lane_id = Column(Integer, nullable=True, index=True)
    total_count = Column(Integer, nullable=False, default=0)
    capacity = Column(Integer, nullable=False, default=120)
    density_ratio = Column(Float, nullable=False, default=0.0)
    congestion_level = Column(String(20), nullable=False, index=True)
    reason = Column(Text, nullable=False)
    window_start = Column(DateTime(timezone=True), nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)


class SignalSimulation(Base):
    __tablename__ = "signal_simulations"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("video_jobs.id"), nullable=True, index=True)
    road_id = Column(String(50), nullable=False, index=True)
    approach = Column(String(80), nullable=False)
    vehicle_count = Column(Integer, nullable=False, default=0)
    green_seconds = Column(Float, nullable=False, default=0.0)
    cycle_seconds = Column(Float, nullable=False, default=0.0)
    baseline_green_seconds = Column(Float, nullable=False, default=0.0)
    baseline_cycle_seconds = Column(Float, nullable=False, default=0.0)
    explanation = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
