import pickle
import numpy as np
import pandas as pd
from datetime import timedelta
from pathlib import Path
from typing import Tuple, Optional, List
from app.config import settings

MIN_HISTORY = 168
MAX_HOURS_AHEAD = 24


class TrafficPredictionService:
    def __init__(self):
        self.bundle: Optional[dict] = None
        self.load_error: Optional[str] = None

    def load_model(self) -> bool:
        if self.bundle is not None:
            return True
        candidates = [
            Path(settings.traffic_prediction_model_path),
            Path(__file__).resolve().parents[3] / "backend" / "ml" / "traffic_prediction" / "model.pkl",
        ]
        for model_path in candidates:
            if model_path.exists():
                try:
                    with open(model_path, "rb") as f:
                        self.bundle = pickle.load(f)
                    return True
                except Exception as e:
                    self.load_error = str(e)
                    return False
        self.load_error = f"model.pkl not found (tried: {[str(c) for c in candidates]})"
        return False

    def _encode_weather(self, value: str, encoder, default_value: str) -> int:
        try:
            return int(encoder.transform([value])[0])
        except (ValueError, Exception):
            return int(encoder.transform([default_value])[0])

    def _features_for(self, target_ts, volumes: List[float]) -> Optional[pd.DataFrame]:
        if len(volumes) < MIN_HISTORY:
            return None

        defaults = self.bundle.get("weather_defaults", {})
        main_enc = self.bundle["weather_main_encoder"]
        desc_enc = self.bundle["weather_desc_encoder"]

        def rolling_std(window: int) -> float:
            return float(np.std(volumes[-window:], ddof=1))

        row = {
            "hour": target_ts.hour,
            "day_of_week": target_ts.weekday(),
            "month": target_ts.month,
            "is_weekend": int(target_ts.weekday() >= 5),
            "is_holiday": defaults.get("is_holiday", 0),
            "temp_c": defaults.get("temp_c", 0.0),
            "rain_1h": defaults.get("rain_1h", 0.0),
            "snow_1h": defaults.get("snow_1h", 0.0),
            "clouds_all": defaults.get("clouds_all", 0.0),
            "weather_main_encoded": self._encode_weather(
                defaults.get("weather_main", "Clear"), main_enc,
                main_enc.classes_[0]),
            "weather_desc_encoded": self._encode_weather(
                defaults.get("weather_description", "clear sky"), desc_enc,
                desc_enc.classes_[0]),
            "lag_1h": volumes[-1],
            "lag_2h": volumes[-2],
            "lag_3h": volumes[-3],
            "lag_24h": volumes[-24],
            "lag_168h": volumes[-168],
            "rolling_mean_3h": float(np.mean(volumes[-3:])),
            "rolling_mean_24h": float(np.mean(volumes[-24:])),
            "rolling_mean_168h": float(np.mean(volumes[-168:])),
            "rolling_std_3h": rolling_std(3),
            "rolling_std_24h": rolling_std(24),
            "rolling_std_168h": rolling_std(168),
        }
        return pd.DataFrame([row], columns=self.bundle["feature_cols"])

    def _naive_predict(self, volumes: List[float]) -> Tuple[float, float]:
        if not volumes:
            return 0.0, 0.0
        recent = volumes[-min(24, len(volumes)):]
        return float(max(0.0, np.mean(recent))), 0.4

    def predict(
        self,
        junction: str,
        hours_ahead: int,
        historical_df: pd.DataFrame,
    ) -> Tuple[float, float]:
        hours_ahead = max(1, min(int(hours_ahead), MAX_HOURS_AHEAD))

        # Extract chronological volumes for this junction from DB history
        volumes: List[float] = []
        last_ts = None
        if historical_df is not None and not historical_df.empty and "Vehicles" in historical_df.columns:
            junc_df = historical_df[historical_df["Junction"] == junction].sort_values("DateTime")
            if not junc_df.empty:
                volumes = [float(v) for v in junc_df["Vehicles"].tolist()]
                last_ts = pd.Timestamp(junc_df["DateTime"].iloc[-1]).to_pydatetime()

        if len(volumes) < MIN_HISTORY:
            # Not enough history for the trained model (needs 168 hourly rows)
            pred, conf = self._naive_predict(volumes)
            return pred, conf

        if not self.load_model():
            pred, conf = self._naive_predict(volumes)
            return pred, conf

        base_conf = float(self.bundle.get("metrics", {}).get("test_r2", 0.75))

        # Recursive multi-step: predict one hour at a time,
        # feeding each prediction back as history for the next step
        prediction = volumes[-1]
        for step in range(1, hours_ahead + 1):
            target_ts = last_ts + timedelta(hours=step)
            features = self._features_for(target_ts, volumes)
            if features is None:
                break
            prediction = max(0.0, float(self.bundle["model"].predict(features)[0]))
            volumes.append(prediction)

        confidence = max(0.1, min(0.95, base_conf * (0.9 ** (hours_ahead - 1))))
        return prediction, round(confidence, 2)


prediction_service = TrafficPredictionService()
