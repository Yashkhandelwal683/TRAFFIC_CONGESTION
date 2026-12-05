"""Image detection endpoints (multipart upload + JSON base64)."""

from __future__ import annotations

import base64

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.services import vision

router = APIRouter(prefix="/api/vision", tags=["vision"])
legacy_router = APIRouter(prefix="/api/v1/traffic", tags=["traffic"])


class Base64Image(BaseModel):
    image_base64: str
    confidence: float = Field(default=0.35, ge=0.05, le=0.95)


def _run(image_bytes: bytes, confidence: float) -> dict:
    try:
        return vision.detect_image_bytes(image_bytes, conf=confidence)
    except vision.VisionError as exc:
        message = str(exc)
        if "Invalid image" in message or "empty" in message.lower():
            raise HTTPException(status_code=400, detail=message) from exc
        raise HTTPException(status_code=503, detail=message) from exc


@router.get("/status")
def vision_status():
    return vision.model_info()


@router.post("/detect")
async def detect_uploaded_image(
    file: UploadFile = File(...),
    confidence: float = Form(default=0.35),
):
    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be an image")
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Uploaded image is empty")
    return _run(data, confidence)


@router.post("/detect/base64")
def detect_base64_image(body: Base64Image):
    raw = body.image_base64.strip()
    if raw.startswith("data:"):
        raw = raw.partition(",")[2]
    try:
        data = base64.b64decode(raw, validate=True)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid base64 image data") from exc
    return _run(data, body.confidence)


@legacy_router.post("/detect/upload")
async def detect_uploaded_image_legacy(
    file: UploadFile = File(...),
    confidence: float = Form(default=0.35),
):
    """Backward-compatible upload endpoint under the legacy traffic namespace."""
    return await detect_uploaded_image(file=file, confidence=confidence)
