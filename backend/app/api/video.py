"""Video upload, job status and result endpoints."""

from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import (
    CongestionRecord,
    SignalSimulation,
    VehicleCrossing,
    VehicleObservation,
    VideoJob,
)
from app.services import signal_sim, video_store
from app.services.observation_forecast import forecast_for_road
from app.services.video_processor import process_video_job

router = APIRouter(prefix="/api/video", tags=["video"])

ALLOWED_EXTENSIONS = {".mp4", ".avi", ".mov", ".mkv", ".webm", ".m4v"}


def _job_or_404(db: Session, job_id: int) -> VideoJob:
    job = db.get(VideoJob, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail=f"Video job {job_id} not found")
    return job


def _safe_processed_path(path_value: str | None, job_id: int) -> Path:
    if not path_value:
        raise HTTPException(status_code=404, detail=f"Job {job_id} has no file for this endpoint")
    path = Path(path_value)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="File is no longer available on disk")
    resolved = path.resolve()
    allowed = (Path(settings.processed_dir).resolve(), Path(settings.upload_dir).resolve())
    if not any(resolved.is_relative_to(root) for root in allowed):
        raise HTTPException(status_code=403, detail="Refusing to serve a file outside the data directory")
    return path


@router.post("/upload")
async def upload_video(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    road_id: str = Form(default="road-1"),
    lane_count: int = Form(default=3),
    line_orientation: str = Form(default="horizontal"),
    line_position: float = Form(default=0.5),
    capacity_per_interval: int = Form(default=120),
    interval_seconds: int = Form(default=60),
    frame_stride: int = Form(default=1),
    process: bool = Form(default=True),
    db: Session = Depends(get_db),
):
    filename = Path(file.filename or "").name
    extension = Path(filename).suffix.lower()
    content_type = file.content_type or ""
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported video type '{extension or 'unknown'}'. Allowed: {sorted(ALLOWED_EXTENSIONS)}",
        )
    if content_type and not (
        content_type.startswith("video/")
        or content_type in {"application/octet-stream", "application/x-matroska"}
    ):
        raise HTTPException(status_code=400, detail="Uploaded file does not look like a video")

    if lane_count < 1 or lane_count > 12:
        raise HTTPException(status_code=422, detail="lane_count must be within 1..12")
    if line_orientation not in ("horizontal", "vertical"):
        raise HTTPException(status_code=422, detail="line_orientation must be 'horizontal' or 'vertical'")
    if not 0.0 <= line_position <= 1.0:
        raise HTTPException(status_code=422, detail="line_position must be within 0..1")
    if capacity_per_interval < 1:
        raise HTTPException(status_code=422, detail="capacity_per_interval must be positive")
    if interval_seconds < 1 or interval_seconds > 3600:
        raise HTTPException(status_code=422, detail="interval_seconds must be within 1..3600")
    if frame_stride < 1 or frame_stride > 60:
        raise HTTPException(status_code=422, detail="frame_stride must be within 1..60")

    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}_{filename}"
    stored_path = upload_dir / stored_name

    total = 0
    with stored_path.open("wb") as handle:
        while chunk := await file.read(1024 * 1024):
            total += len(chunk)
            if total > 500 * 1024 * 1024:
                handle.close()
                stored_path.unlink(missing_ok=True)
                raise HTTPException(status_code=413, detail="Video exceeds the 500 MB upload limit")
            handle.write(chunk)

    if total == 0:
        stored_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="Uploaded video is empty")

    job = VideoJob(
        filename=filename,
        stored_path=str(stored_path),
        status="queued",
        road_id=road_id.strip()[:50] or "road-1",
        lane_count=lane_count,
        line_orientation=line_orientation,
        line_position=line_position,
        capacity_per_interval=capacity_per_interval,
        interval_seconds=interval_seconds,
        frame_stride=frame_stride,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    if process:
        background_tasks.add_task(process_video_job, job.id)

    return {**video_store.job_to_dict(job), "processing_scheduled": bool(process)}


@router.get("/jobs")
def list_jobs(
    status: str | None = Query(default=None, pattern="^(queued|processing|completed|failed)$"),
    limit: int = Query(default=30, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    query = db.query(VideoJob)
    if status:
        query = query.filter(VideoJob.status == status)
    total = query.count()
    rows = query.order_by(VideoJob.created_at.desc(), VideoJob.id.desc()).offset(offset).limit(limit).all()
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "jobs": [video_store.job_to_dict(row) for row in rows],
    }


@router.get("/status/{job_id}")
def job_status(job_id: int, db: Session = Depends(get_db)):
    return video_store.job_to_dict(_job_or_404(db, job_id))


@router.get("/{job_id}/result")
def job_result(
    job_id: int,
    crossing_limit: int = Query(default=200, ge=1, le=1000),
    db: Session = Depends(get_db),
):
    job = _job_or_404(db, job_id)
    crossings = (
        db.query(VehicleCrossing)
        .filter(VehicleCrossing.job_id == job.id)
        .order_by(VehicleCrossing.timestamp_seconds.asc(), VehicleCrossing.id.asc())
        .limit(crossing_limit)
        .all()
    )
    observations = (
        db.query(VehicleObservation)
        .filter(VehicleObservation.job_id == job.id)
        .order_by(VehicleObservation.window_start.asc(), VehicleObservation.id.asc())
        .limit(1000)
        .all()
    )
    congestion = (
        db.query(CongestionRecord)
        .filter(CongestionRecord.job_id == job.id)
        .order_by(CongestionRecord.window_start.asc(), CongestionRecord.id.asc())
        .limit(1000)
        .all()
    )
    forecast = forecast_for_road(
        db,
        job.road_id,
        horizon=3,
        job_id=job.id,
        window_seconds=job.interval_seconds,
    )

    signal = None
    if job.summary_json:
        import json

        try:
            summary = json.loads(job.summary_json)
            lanes = summary.get("counts_by_lane") or {}
            if lanes:
                approaches = [
                    {"name": f"lane-{lane}", "vehicle_count": count}
                    for lane, count in sorted(lanes.items(), key=lambda item: str(item[0]))
                ]
                signal = signal_sim.simulate(approaches)
        except Exception:
            signal = None

    return {
        "job": video_store.job_to_dict(job),
        "crossings": [video_store.crossing_to_dict(row) for row in crossings],
        "observations": [video_store.observation_to_dict(row) for row in observations],
        "congestion": [video_store.congestion_to_dict(row) for row in congestion],
        "forecast": forecast,
        "signal": signal,
    }


@router.get("/{job_id}/crossings")
def job_crossings(
    job_id: int,
    limit: int = Query(default=200, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    _job_or_404(db, job_id)
    query = db.query(VehicleCrossing).filter(VehicleCrossing.job_id == job_id)
    total = query.count()
    rows = (
        query.order_by(VehicleCrossing.timestamp_seconds.asc(), VehicleCrossing.id.asc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return {
        "job_id": job_id,
        "total": total,
        "limit": limit,
        "offset": offset,
        "rows": [video_store.crossing_to_dict(row) for row in rows],
    }


@router.get("/{job_id}/observations")
def job_observations(
    job_id: int,
    limit: int = Query(default=300, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    _job_or_404(db, job_id)
    query = db.query(VehicleObservation).filter(VehicleObservation.job_id == job_id)
    total = query.count()
    rows = (
        query.order_by(VehicleObservation.window_start.asc(), VehicleObservation.id.asc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return {
        "job_id": job_id,
        "total": total,
        "limit": limit,
        "offset": offset,
        "rows": [video_store.observation_to_dict(row) for row in rows],
    }


@router.get("/{job_id}/preview")
def job_preview(job_id: int, db: Session = Depends(get_db)):
    job = _job_or_404(db, job_id)
    path = _safe_processed_path(job.preview_path, job_id)
    return FileResponse(path, media_type="image/jpeg", filename=f"job_{job_id}_preview.jpg")


@router.get("/{job_id}/output")
def job_output(job_id: int, db: Session = Depends(get_db)):
    job = _job_or_404(db, job_id)
    path = _safe_processed_path(job.output_path, job_id)
    return FileResponse(path, media_type="video/mp4", filename=f"job_{job_id}_annotated.mp4")


@router.post("/{job_id}/reprocess")
def reprocess_job(
    job_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    job = _job_or_404(db, job_id)
    if job.status == "processing":
        raise HTTPException(status_code=409, detail="Job is already processing")
    if not job.stored_path or not Path(job.stored_path).is_file():
        raise HTTPException(status_code=409, detail="Original upload is no longer available")
    job.status = "queued"
    job.error = None
    db.commit()
    background_tasks.add_task(process_video_job, job.id)
    return {"job_id": job.id, "status": job.status, "processing_scheduled": True}


@router.delete("/{job_id}")
def delete_job(job_id: int, db: Session = Depends(get_db)):
    job = _job_or_404(db, job_id)
    if job.status == "processing":
        raise HTTPException(status_code=409, detail="Cannot delete a job while it is processing")

    db.query(VehicleCrossing).filter(VehicleCrossing.job_id == job_id).delete()
    db.query(VehicleObservation).filter(VehicleObservation.job_id == job_id).delete()
    db.query(CongestionRecord).filter(CongestionRecord.job_id == job_id).delete()
    db.query(SignalSimulation).filter(SignalSimulation.job_id == job_id).delete()
    files_removed = [
        video_store.safe_delete(job.stored_path),
        video_store.safe_delete(job.preview_path),
        video_store.safe_delete(job.output_path),
    ]
    db.delete(job)
    db.commit()
    return {"deleted_job_id": job_id, "files_removed": sum(1 for value in files_removed if value)}
