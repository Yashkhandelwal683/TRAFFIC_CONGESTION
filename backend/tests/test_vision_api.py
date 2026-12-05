def test_vision_status_reports_classes(client):
    res = client.get("/api/vision/status")
    assert res.status_code == 200
    body = res.json()
    assert set(body["classes"]) == {"car", "motorcycle", "bus", "truck"}
    assert body["custom_dataset_available"] is False


def test_vision_rejects_invalid_base64(client):
    res = client.post("/api/vision/detect/base64", json={"image_base64": "not-an-image"})
    assert res.status_code == 400


def test_vision_rejects_empty_or_wrong_upload(client):
    empty = client.post(
        "/api/vision/detect",
        files={"file": ("empty.jpg", b"", "image/jpeg")},
    )
    assert empty.status_code == 400

    wrong = client.post(
        "/api/vision/detect",
        files={"file": ("note.txt", b"hello", "text/plain")},
    )
    assert wrong.status_code == 400


def test_vision_legacy_upload_rejects_wrong_type(client):
    res = client.post(
        "/api/v1/traffic/detect/upload",
        files={"file": ("note.txt", b"hello", "text/plain")},
    )
    assert res.status_code == 400


def test_vision_valid_small_image_responds_or_reports_model_unavailable(client):
    # A valid synthetic PNG should either be detected or return a clear 503 if weights
    # cannot be loaded (offline environment). It must never return a fake count.
    import cv2
    import numpy as np

    ok, encoded = cv2.imencode(".png", np.zeros((64, 64, 3), dtype=np.uint8))
    assert ok
    png = encoded.tobytes()
    res = client.post(
        "/api/vision/detect",
        files={"file": ("tiny.png", png, "image/png")},
    )
    assert res.status_code in (200, 503)
    if res.status_code == 200:
        assert "counts" in res.json()
        assert res.json()["preview_base64"].startswith("data:image/jpeg;base64,")
    else:
        assert "detail" in res.json()
