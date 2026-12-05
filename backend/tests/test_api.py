import base64
from datetime import datetime, timedelta

from app.models import TrafficLog


def _log_payload(**overrides):
    payload = {
        "junction": "1",
        "vehicle_count": 12,
        "congestion_level": "medium",
        "source": "manual",
    }
    payload.update(overrides)
    return payload


def test_root(client):
    res = client.get("/")
    assert res.status_code == 200
    if res.headers["content-type"].startswith("application/json"):
        assert res.json()["docs"] == "/docs"
    else:
        # frontend/dist exists: root serves the built SPA shell instead of JSON
        assert "text/html" in res.headers["content-type"]
        assert "<div id=\"root\">" in res.text


def test_health_reports_connected(client):
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert body["database"] == "connected"


def test_create_log_and_read_it_back(client):
    res = client.post("/api/v1/traffic/log", json=_log_payload())
    assert res.status_code == 200
    body = res.json()
    assert body["junction"] == "1"
    assert body["vehicle_count"] == 12
    assert body["id"] > 0

    logs = client.get("/api/v1/traffic/logs", params={"junction": "1", "hours": 24})
    assert logs.status_code == 200
    assert [log["id"] for log in logs.json()] == [body["id"]]


def test_create_log_validates_fields(client):
    assert client.post("/api/v1/traffic/log", json=_log_payload(vehicle_count=-1)).status_code == 422
    assert client.post("/api/v1/traffic/log", json=_log_payload(congestion_level="jam")).status_code == 422
    assert client.post("/api/v1/traffic/log", json=_log_payload(source="camera")).status_code == 422


def test_logs_can_be_filtered_by_junction(client):
    client.post("/api/v1/traffic/log", json=_log_payload(junction="1"))
    client.post("/api/v1/traffic/log", json=_log_payload(junction="2"))

    res = client.get("/api/v1/traffic/logs", params={"junction": "2"})
    assert res.status_code == 200
    assert {log["junction"] for log in res.json()} == {"2"}


def test_logs_query_limits_are_validated(client):
    assert client.get("/api/v1/traffic/logs", params={"hours": 0}).status_code == 422
    assert client.get("/api/v1/traffic/logs", params={"limit": 0}).status_code == 422


def test_congestion_unknown_without_data(client):
    res = client.get("/api/v1/traffic/congestion/9")
    assert res.status_code == 200
    assert res.json()["congestion_level"] == "unknown"


def test_congestion_uses_latest_log(client):
    client.post("/api/v1/traffic/log", json=_log_payload(congestion_level="high", vehicle_count=30))
    res = client.get("/api/v1/traffic/congestion/1")
    assert res.status_code == 200
    body = res.json()
    assert body["congestion_level"] == "high"
    assert body["vehicle_count"] == 30


def test_congestion_accepts_log_older_than_one_hour(client, session):
    session.add(
        TrafficLog(
            timestamp=datetime.now() - timedelta(hours=2),
            junction="1",
            vehicle_count=30,
            congestion_level="high",
            source="csv",
        )
    )
    session.commit()

    res = client.get("/api/v1/traffic/congestion/1")
    assert res.status_code == 200
    assert res.json()["congestion_level"] == "high"


def test_stats_without_data(client):
    res = client.get("/api/v1/traffic/stats/9")
    assert res.status_code == 200
    assert "message" in res.json()


def test_stats_after_logs(client):
    for count in (10, 20, 30):
        client.post("/api/v1/traffic/log", json=_log_payload(vehicle_count=count))

    res = client.get("/api/v1/traffic/stats/1")
    assert res.status_code == 200
    body = res.json()
    assert body["total_logs"] == 3
    assert body["avg_vehicles"] == 20.0
    assert body["max_vehicles"] == 30
    assert body["min_vehicles"] == 10


def test_predict_falls_back_to_naive_without_history(client):
    res = client.post(
        "/api/v1/traffic/predict",
        json={"junction": "1", "hours_ahead": 1},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["junction"] == "1"
    assert body["hours_ahead"] == 1
    assert body["predicted_vehicles"] == 0.0
    assert body["confidence"] == 0.0


def test_predict_rejects_invalid_horizon(client):
    assert client.post(
        "/api/v1/traffic/predict",
        json={"junction": "1", "hours_ahead": 0},
    ).status_code == 422
    assert client.post(
        "/api/v1/traffic/predict",
        json={"junction": "1", "hours_ahead": 25},
    ).status_code == 422


def test_predict_stores_prediction_log(client):
    client.post("/api/v1/traffic/predict", json={"junction": "1", "hours_ahead": 2})
    res = client.get("/api/v1/traffic/predictions/1")
    assert res.status_code == 200
    body = res.json()
    assert len(body) == 1
    assert body[0]["prediction_horizon_hours"] == 2


def test_predict_with_enough_history_returns_finite_value(client, session):
    now = datetime.now()
    for i in range(200, 0, -1):
        session.add(
            TrafficLog(
                timestamp=now - timedelta(hours=i),
                junction="1",
                vehicle_count=1000 + (i % 24) * 50,
                congestion_level="medium",
                source="csv",
            )
        )
    session.commit()

    res = client.post(
        "/api/v1/traffic/predict",
        json={"junction": "1", "hours_ahead": 3},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["predicted_vehicles"] >= 0
    assert 0.0 < body["confidence"] <= 1.0


def test_detect_rejects_invalid_image(client):
    bad = base64.b64encode(b"this is not an image").decode()
    res = client.post("/api/v1/traffic/detect", json={"image_base64": bad})
    assert res.status_code == 400
    assert "Invalid image" in res.json()["detail"]


def test_detect_rejects_empty_image(client):
    res = client.post("/api/v1/traffic/detect", json={"image_base64": ""})
    assert res.status_code == 400
