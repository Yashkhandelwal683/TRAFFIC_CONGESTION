import cv2
import numpy as np
import pytest
from sqlalchemy.orm import sessionmaker

from app.config import settings as app_settings
from app.models import CongestionRecord, VehicleCrossing, VehicleObservation
from app.services import video_processor


@pytest.fixture()
def fake_pipeline(monkeypatch, test_engine, tmp_path):
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    monkeypatch.setattr(video_processor, "SessionLocal", TestingSessionLocal)
    monkeypatch.setattr(app_settings, "upload_dir", str(tmp_path / "uploads"))
    monkeypatch.setattr(app_settings, "processed_dir", str(tmp_path / "processed"))
    monkeypatch.setattr(app_settings, "max_video_frames", 120)

    calls = {"n": 0}

    def fake_track_frame(frame, conf=None):
        calls["n"] += 1
        y = 5 + calls["n"] * 10
        return [
            {
                "class": "car",
                "class_id": 2,
                "confidence": 0.91,
                "bbox": [60.0, float(y - 6), 90.0, float(y + 6)],
                "center": [75.0, float(y)],
                "track_id": 7,
            }
        ]

    monkeypatch.setattr(video_processor.vision, "track_frame", fake_track_frame)
    return {"session_factory": TestingSessionLocal, "calls": calls}


def _write_video(path, frames=12, size=(100, 100), fps=5):
    writer = cv2.VideoWriter(
        str(path),
        cv2.VideoWriter_fourcc(*"MJPG"),
        fps,
        size,
    )
    assert writer.isOpened(), "OpenCV could not create the synthetic test video"
    for index in range(frames):
        frame = np.zeros((size[1], size[0], 3), dtype=np.uint8)
        cv2.circle(frame, (75, 5 + index * 8), 5, (255, 255, 255), -1)
        writer.write(frame)
    writer.release()


def test_video_upload_runs_pipeline_and_persists_results(client, fake_pipeline, tmp_path):
    video_path = tmp_path / "clip.avi"
    _write_video(video_path)

    with video_path.open("rb") as handle:
        response = client.post(
            "/api/video/upload",
            files={"file": ("clip.avi", handle, "video/x-msvideo")},
            data={
                "road_id": "test-road",
                "lane_count": "2",
                "line_orientation": "horizontal",
                "line_position": "0.5",
                "capacity_per_interval": "5",
                "interval_seconds": "5",
                "frame_stride": "1",
            },
        )

    assert response.status_code == 200, response.text
    job_id = response.json()["id"]

    status = client.get(f"/api/video/status/{job_id}")
    assert status.status_code == 200
    assert status.json()["status"] == "completed", status.json()

    result = client.get(f"/api/video/{job_id}/result").json()
    assert result["job"]["total_vehicles"] >= 1
    assert len(result["crossings"]) >= 1
    assert len(result["observations"]) >= 1
    assert len(result["congestion"]) >= 1
    assert result["forecast"]["predictions"]
    assert result["signal"] is not None

    session = fake_pipeline["session_factory"]()
    try:
        assert session.query(VehicleCrossing).filter_by(job_id=job_id).count() >= 1
        assert session.query(VehicleObservation).filter_by(job_id=job_id).count() >= 1
        assert session.query(CongestionRecord).filter_by(job_id=job_id).count() >= 1
    finally:
        session.close()

    preview = client.get(f"/api/video/{job_id}/preview")
    assert preview.status_code == 200
    assert preview.headers["content-type"].startswith("image/")

    output = client.get(f"/api/video/{job_id}/output")
    assert output.status_code == 200
    assert output.headers["content-type"].startswith("video/")

    jobs = client.get("/api/video/jobs").json()
    assert any(row["id"] == job_id for row in jobs["jobs"])

    deleted = client.delete(f"/api/video/{job_id}")
    assert deleted.status_code == 200
    assert client.get(f"/api/video/status/{job_id}").status_code == 404


def test_video_upload_rejects_unsupported_extension(client):
    response = client.post(
        "/api/video/upload",
        files={"file": ("notes.txt", b"not a video", "text/plain")},
    )
    assert response.status_code == 400


def test_video_unknown_job_returns_404(client):
    assert client.get("/api/video/status/99999").status_code == 404
    assert client.get("/api/video/99999/result").status_code == 404
    assert client.get("/api/video/99999/preview").status_code == 404


def test_video_rejects_invalid_form_values(client, tmp_path):
    video_path = tmp_path / "clip.avi"
    _write_video(video_path, frames=2)
    with video_path.open("rb") as handle:
        response = client.post(
            "/api/video/upload",
            files={"file": ("clip.avi", handle, "video/x-msvideo")},
            data={"lane_count": "0"},
        )
    assert response.status_code == 422


def test_signal_and_traffic_endpoints(client):
    signal = client.post(
        "/api/signal/simulate",
        json={
            "approaches": [
                {"name": "north", "vehicle_count": 40},
                {"name": "south", "vehicle_count": 10},
            ],
            "save": True,
        },
    )
    assert signal.status_code == 200
    body = signal.json()
    assert body["after"]["strategy"] == "demand_weighted"
    assert body["saved_ids"]

    latest = client.get("/api/signal/latest").json()
    assert latest["rows"]

    history = client.get("/api/traffic/history").json()
    assert "rows" in history

    congestion = client.get("/api/traffic/congestion").json()
    assert "rows" in congestion

    forecast = client.get("/api/forecast?road_id=test-road").json()
    assert forecast["road_id"] == "test-road"

    metrics = client.get("/api/ml/metrics")
    assert metrics.status_code == 200
    assert metrics.json()["model"]["test_metrics"]["r2"] > 0
