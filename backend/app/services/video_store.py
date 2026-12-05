"""Serialization and file helpers for the camera/video module."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from app.models import CongestionRecord, VehicleCrossing, VehicleObservation, VideoJob
from app.config import settings


def _iso(value) -> str | None:
    return value.isoformat() if value is not None else None


def job_to_dict(job: VideoJob) -> dict[str, Any]:
    summary = None
    if job.summary_json:
        try:
            summary = json.loads(job.summary_json)
        except Exception:
            summary = {"raw": job.summary_json}
    return {
        "id": job.id,
        "filename": job.filename,
        "status": job.status,
        "road_id": job.road_id,
        "config": {
            "lane_count": job.lane_count,
            "line_orientation": job.line_orientation,
            "line_position": job.line_position,
            "capacity_per_interval": job.capacity_per_interval,
            "interval_seconds": job.interval_seconds,
            "frame_stride": job.frame_stride,
        },
        "fps": job.fps,
        "frame_count": job.frame_count,
        "duration_seconds": job.duration_seconds,
        "processed_frames": job.processed_frames,
        "total_vehicles": job.total_vehicles,
        "summary": summary,
        "error": job.error,
        "created_at": _iso(job.created_at),
        "updated_at": _iso(job.updated_at),
        "finished_at": _iso(job.finished_at),
        "preview_url": f"/api/video/{job.id}/preview" if job.preview_path else None,
        "output_url": f"/api/video/{job.id}/output" if job.output_path else None,
    }


def crossing_to_dict(row: VehicleCrossing) -> dict:
    return {
        "id": row.id,
        "job_id": row.job_id,
        "track_id": row.track_id,
        "vehicle_type": row.vehicle_type,
        "confidence": row.confidence,
        "direction": row.direction,
        "lane_id": row.lane_id,
        "frame_index": row.frame_index,
        "timestamp_seconds": row.timestamp_seconds,
        "center_x": row.center_x,
        "center_y": row.center_y,
    }


def observation_to_dict(row: VehicleObservation) -> dict:
    return {
        "id": row.id,
        "job_id": row.job_id,
        "road_id": row.road_id,
        "lane_id": row.lane_id,
        "vehicle_type": row.vehicle_type,
        "direction": row.direction,
        "vehicle_count": row.vehicle_count,
        "total_count": row.total_count,
        "window_start": _iso(row.window_start),
        "window_seconds": row.window_seconds,
    }


def congestion_to_dict(row: CongestionRecord) -> dict:
    return {
        "id": row.id,
        "job_id": row.job_id,
        "road_id": row.road_id,
        "lane_id": row.lane_id,
        "total_count": row.total_count,
        "capacity": row.capacity,
        "density_ratio": row.density_ratio,
        "congestion_level": row.congestion_level,
        "reason": row.reason,
        "window_start": _iso(row.window_start),
        "created_at": _iso(row.created_at),
    }


def safe_delete(path_value: str | None) -> bool:
    if not path_value:
        return False
    path = Path(path_value)
    try:
        resolved = path.resolve()
    except Exception:
        return False
    allowed = [Path(settings.upload_dir).resolve(), Path(settings.processed_dir).resolve()]
    if not any(str(resolved).startswith(str(root)) for root in allowed):
        return False
    if resolved.is_file():
        resolved.unlink()
        return True
    return False
