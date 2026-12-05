from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from typing import List, Optional
import pandas as pd
from app.models import TrafficLog, PredictionLog
from app.schemas import TrafficLogCreate, PredictionLogCreate

class DatabaseService:
    def __init__(self, db: Session):
        self.db = db

    def create_traffic_log(self, log: TrafficLogCreate) -> TrafficLog:
        db_log = TrafficLog(timestamp=datetime.now(), **log.model_dump())
        self.db.add(db_log)
        self.db.commit()
        self.db.refresh(db_log)
        return db_log

    def get_traffic_logs(
        self,
        junction: Optional[str] = None,
        hours: int = 24,
        limit: int = 1000
    ) -> List[TrafficLog]:
        query = self.db.query(TrafficLog)
        if junction:
            query = query.filter(TrafficLog.junction == junction)
        since = datetime.now() - timedelta(hours=hours)
        query = query.filter(TrafficLog.timestamp >= since)
        return query.order_by(TrafficLog.timestamp.desc()).limit(limit).all()

    def get_traffic_logs_as_df(self, hours: int = 168) -> pd.DataFrame:
        since = datetime.now() - timedelta(hours=hours)
        logs = self.db.query(TrafficLog).filter(
            TrafficLog.timestamp >= since
        ).order_by(TrafficLog.timestamp.asc()).all()

        data = [{
            "DateTime": log.timestamp,
            "Junction": log.junction,
            "Vehicles": log.vehicle_count,
            "ID": log.id
        } for log in logs]

        return pd.DataFrame(data, columns=["DateTime", "Junction", "Vehicles", "ID"])

    def create_prediction_log(self, log: PredictionLogCreate) -> PredictionLog:
        db_log = PredictionLog(timestamp=datetime.now(), **log.model_dump())
        self.db.add(db_log)
        self.db.commit()
        self.db.refresh(db_log)
        return db_log

    def update_prediction_actual(self, prediction_id: int, actual: int):
        log = self.db.query(PredictionLog).filter(PredictionLog.id == prediction_id).first()
        if log:
            log.actual_vehicles = actual
            self.db.commit()

    def get_recent_predictions(self, junction: str, limit: int = 10) -> List[PredictionLog]:
        return self.db.query(PredictionLog).filter(
            PredictionLog.junction == junction
        ).order_by(PredictionLog.timestamp.desc()).limit(limit).all()