from datetime import datetime, timedelta

import pandas as pd

from app.services.prediction import MAX_HOURS_AHEAD, MIN_HISTORY, TrafficPredictionService


def _history(hours=MIN_HISTORY + 10):
    end = datetime.now()
    rows = [
        {
            "DateTime": end - timedelta(hours=offset),
            "Junction": "1",
            "Vehicles": 1000.0 + (offset % 24) * 10,
            "ID": offset,
        }
        for offset in range(hours, 0, -1)
    ]
    return pd.DataFrame(rows, columns=["DateTime", "Junction", "Vehicles", "ID"])


def test_naive_prediction_without_history():
    service = TrafficPredictionService()
    predicted, confidence = service.predict("1", 1, pd.DataFrame())
    assert predicted == 0.0
    assert confidence == 0.0


def test_prediction_clamps_horizon(monkeypatch):
    service = TrafficPredictionService()
    monkeypatch.setattr(service, "load_model", lambda: False)
    predicted, confidence = service.predict("1", 999, _history())
    assert predicted >= 0.0
    assert 0.0 < confidence <= 1.0
    assert MAX_HOURS_AHEAD == 24
