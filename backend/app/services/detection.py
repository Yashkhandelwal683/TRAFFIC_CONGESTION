import base64
import cv2
import numpy as np
from typing import List, Dict, Tuple
from ultralytics import YOLO
from app.config import settings

class VehicleDetectionService:
    def __init__(self):
        self.model = None
        self.class_names = {
            0: "car", 1: "truck", 2: "bus", 3: "motorcycle",
            4: "bicycle", 5: "van", 6: "rickshaw", 7: "person"
        }
        self.vehicle_classes = {0, 1, 2, 3, 4, 5, 6}

    def load_model(self):
        if self.model is None:
            try:
                self.model = YOLO(settings.vehicle_detection_model_path)
            except Exception as e:
                print(f"Model not found at {settings.vehicle_detection_model_path}, using YOLOv8n")
                self.model = YOLO("yolov8n.pt")

    def detect_from_base64(self, image_base64: str) -> Tuple[int, List[Dict], str]:
        image_base64 = (image_base64 or "").strip()
        if not image_base64:
            raise ValueError("image_base64 is empty")

        if image_base64.startswith("data:"):
            _, _, image_base64 = image_base64.partition(",")

        try:
            img_data = base64.b64decode(image_base64, validate=True)
        except Exception as exc:
            raise ValueError("Invalid image data") from exc

        nparr = np.frombuffer(img_data, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if img is None:
            raise ValueError("Invalid image data")

        self.load_model()

        results = self.model(img, verbose=False)
        return self._process_results(results[0])

    def detect_from_frame(self, frame: np.ndarray) -> Tuple[int, List[Dict], str]:
        self.load_model()
        results = self.model(frame, verbose=False)
        return self._process_results(results[0])

    def _process_results(self, result) -> Tuple[int, List[Dict], str]:
        detections = []
        vehicle_count = 0

        for box in result.boxes:
            cls_id = int(box.cls[0])
            if cls_id in self.vehicle_classes:
                vehicle_count += 1
                x1, y1, x2, y2 = map(int, box.xyxy[0])
                conf = float(box.conf[0])
                detections.append({
                    "class": self.class_names.get(cls_id, f"class_{cls_id}"),
                    "confidence": round(conf, 3),
                    "bbox": [x1, y1, x2, y2]
                })

        congestion = self._estimate_congestion(vehicle_count)
        return vehicle_count, detections, congestion

    def _estimate_congestion(self, count: int) -> str:
        if count <= 5:
            return "low"
        elif count <= 15:
            return "medium"
        return "high"

detection_service = VehicleDetectionService()