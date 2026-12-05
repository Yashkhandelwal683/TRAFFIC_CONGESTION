"""Pretrained YOLO vehicle detection shared by image and video endpoints.

Custom weights from Dataset A are not available, so the service falls back to the
COCO-pretrained `yolov8n.pt` and only counts vehicle classes. No custom accuracy is
claimed anywhere in the API or UI.
"""

from __future__ import annotations

import base64
import threading
from typing import Any

import cv2
import numpy as np

from app.config import settings

# COCO class ids used by YOLOv8n
COCO_VEHICLE_CLASSES = {2: "car", 3: "motorcycle", 5: "bus", 7: "truck"}


class VisionError(RuntimeError):
    """Raised when the detector cannot be loaded or an image cannot be decoded."""


_model = None
_model_lock = threading.Lock()
_inference_lock = threading.RLock()
_model_source: str | None = None


def _load_model():
    global _model, _model_source
    if _model is not None:
        return _model
    with _model_lock:
        if _model is not None:
            return _model
        try:
            from ultralytics import YOLO
        except Exception as exc:  # pragma: no cover - dependency missing
            raise VisionError(f"ultralytics is not installed: {exc}") from exc

        candidates = [settings.yolo_weights_path, "yolov8n.pt"]
        last_error: Exception | None = None
        for candidate in candidates:
            if not candidate:
                continue
            try:
                _model = YOLO(candidate)
                _model_source = candidate
                return _model
            except Exception as exc:  # pragma: no cover - network/weights issue
                last_error = exc
        raise VisionError(f"Unable to load a YOLO model: {last_error}")


def model_info() -> dict:
    return {
        "loaded": _model is not None,
        "weights": _model_source or settings.yolo_weights_path,
        "fallback": "yolov8n.pt (COCO pretrained)",
        "custom_dataset_available": False,
        "classes": list(COCO_VEHICLE_CLASSES.values()),
        "note": (
            "Dataset A (annotated vehicle images) is not present, so no custom detector "
            "was trained. Counts come from a COCO-pretrained YOLO model."
        ),
    }


def reset_tracking() -> None:
    """Clear tracker state so a new video does not inherit ids from the previous one."""
    with _inference_lock:
        if _model is not None:
            try:
                _model.predictor = None
            except Exception:
                pass


def _result_to_detections(result, with_track: bool) -> list[dict]:
    detections: list[dict] = []
    boxes = getattr(result, "boxes", None)
    if boxes is None:
        return detections
    for box in boxes:
        cls_id = int(box.cls[0])
        if cls_id not in COCO_VEHICLE_CLASSES:
            continue
        x1, y1, x2, y2 = (float(v) for v in box.xyxy[0])
        track_id = None
        if with_track and getattr(box, "id", None) is not None:
            try:
                track_id = int(box.id[0])
            except Exception:
                track_id = None
        detections.append(
            {
                "class": COCO_VEHICLE_CLASSES[cls_id],
                "class_id": cls_id,
                "confidence": round(float(box.conf[0]), 4),
                "bbox": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                "center": [round((x1 + x2) / 2, 1), round((y1 + y2) / 2, 1)],
                "track_id": track_id,
            }
        )
    return detections


def detect_frame(frame: np.ndarray, conf: float | None = None) -> list[dict]:
    model = _load_model()
    with _inference_lock:
        result = model.predict(frame, conf=conf or settings.yolo_confidence, verbose=False)[0]
    return _result_to_detections(result, with_track=False)


def track_frame(frame: np.ndarray, conf: float | None = None) -> list[dict]:
    model = _load_model()
    with _inference_lock:
        result = model.track(
            frame,
            conf=conf or settings.yolo_confidence,
            persist=True,
            tracker="bytetrack.yaml",
            verbose=False,
        )[0]
    return _result_to_detections(result, with_track=True)


def annotate_frame(frame: np.ndarray, detections: list[dict], line: dict | None = None) -> np.ndarray:
    canvas = frame.copy()
    for det in detections:
        x1, y1, x2, y2 = (int(v) for v in det["bbox"])
        colour = (16, 185, 129)
        cv2.rectangle(canvas, (x1, y1), (x2, y2), colour, 2)
        label = f"{det['class']} {det['confidence']:.2f}"
        if det.get("track_id") is not None:
            label = f"#{det['track_id']} {label}"
        (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
        cv2.rectangle(canvas, (x1, max(0, y1 - th - 6)), (x1 + tw + 6, y1), colour, -1)
        cv2.putText(
            canvas, label, (x1 + 3, max(10, y1 - 5)),
            cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA,
        )

    if line:
        h, w = canvas.shape[:2]
        if line.get("orientation") == "vertical":
            x = int(float(line.get("position", 0.5)) * w)
            cv2.line(canvas, (x, 0), (x, h), (59, 130, 246), 2)
        else:
            y = int(float(line.get("position", 0.5)) * h)
            cv2.line(canvas, (0, y), (w, y), (59, 130, 246), 2)
    return canvas


def counts_by_class(detections: list[dict]) -> dict[str, int]:
    counts = {name: 0 for name in COCO_VEHICLE_CLASSES.values()}
    for det in detections:
        counts[det["class"]] = counts.get(det["class"], 0) + 1
    counts["total"] = sum(counts[name] for name in COCO_VEHICLE_CLASSES.values())
    return counts


def detect_image_bytes(image_bytes: bytes, conf: float | None = None) -> dict:
    if not image_bytes:
        raise VisionError("image is empty")
    nparr = np.frombuffer(image_bytes, np.uint8)
    frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if frame is None:
        raise VisionError("Invalid image data")

    detections = detect_frame(frame, conf=conf)
    annotated = annotate_frame(frame, detections)
    ok, encoded = cv2.imencode(".jpg", annotated, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
    if not ok:
        raise VisionError("Could not encode annotated image")

    h, w = frame.shape[:2]
    return {
        "width": int(w),
        "height": int(h),
        "counts": counts_by_class(detections),
        "detections": detections,
        "preview_base64": "data:image/jpeg;base64," + base64.b64encode(encoded.tobytes()).decode("ascii"),
        "model": model_info(),
    }
