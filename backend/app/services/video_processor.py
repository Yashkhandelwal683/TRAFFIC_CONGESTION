"""Background video processing: YOLO detection + ByteTrack + virtual-line counting.

The job runs in a FastAPI background task with its own SQLAlchemy session. Results are
persisted as crossings, aggregated observations, congestion records and a summary.
"""

from __future__ import annotations

import json
import threading
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

import cv2

from app.config import settings
from app.database import SessionLocal
from app.models import CongestionRecord, VehicleCrossing, VehicleObservation, VideoJob
from app.services import vision
from app.services.congestion import classify_congestion
from app.services.line_counter import VirtualLineCounter

# The YOLO tracker keeps process-global state, so video jobs are processed one at a
# time. This prevents two uploads from interleaving their ByteTrack ids.
_JOB_LOCK = threading.Lock()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_naive(value):
    return value.replace(tzinfo=None) if value is not None and value.tzinfo is not None else value


def process_video_job(job_id: int) -> None:
    with _JOB_LOCK:
        _process_video_job(job_id)


def _process_video_job(job_id: int) -> None:
    db = SessionLocal()
    job = db.get(VideoJob, job_id)
    if job is None:
        db.close()
        return

    try:
        if job.status == "processing":
            return
        job.status = "processing"
        job.error = None
        db.commit()

        source = Path(job.stored_path or "")
        if not source.is_file():
            raise ValueError("Uploaded video file is missing on disk")

        cap = cv2.VideoCapture(str(source))
        if not cap.isOpened():
            raise ValueError("Could not open the uploaded video")

        fps = float(cap.get(cv2.CAP_PROP_FPS) or 0) or 25.0
        reported_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
        if width <= 0 or height <= 0:
            raise ValueError("Video has invalid dimensions")

        stride = max(1, int(job.frame_stride or 1))
        interval_seconds = max(1, int(job.interval_seconds or 60))
        capacity = max(1, int(job.capacity_per_interval or 120))
        max_frames = max(1, int(settings.max_video_frames))

        job.fps = round(fps, 3)
        job.frame_count = reported_frames or None
        job.duration_seconds = round(reported_frames / fps, 3) if reported_frames else None
        job.processed_frames = 0
        db.commit()

        counter = VirtualLineCounter(
            orientation=job.line_orientation,
            position=job.line_position,
            lane_count=job.lane_count,
        )
        vision.reset_tracking()

        video_dir = Path(settings.processed_dir) / "videos"
        preview_dir = Path(settings.processed_dir) / "previews"
        video_dir.mkdir(parents=True, exist_ok=True)
        preview_dir.mkdir(parents=True, exist_ok=True)
        output_path = video_dir / f"job_{job.id}_annotated.mp4"
        preview_path = preview_dir / f"job_{job.id}.jpg"

        writer_fps = max(1.0, fps / stride)
        writer = cv2.VideoWriter(
            str(output_path),
            cv2.VideoWriter_fourcc(*"mp4v"),
            writer_fps,
            (width, height),
        )

        interval_groups: dict[tuple[int, int, str, str], int] = defaultdict(int)
        interval_totals: Counter[int] = Counter()
        lane_interval_totals: Counter[tuple[int, int]] = Counter()
        class_counts: Counter[str] = Counter()
        direction_counts: Counter[str] = Counter()
        lane_counts: Counter[int] = Counter()
        crossings: list[VehicleCrossing] = []

        frame_index = -1
        processed = 0
        preview_saved = False
        preview_with_detection = False
        base_time = _as_naive(job.created_at) or _utcnow()

        while True:
            ok, frame = cap.read()
            if not ok:
                break
            frame_index += 1
            if frame_index % stride != 0:
                continue

            processed += 1
            if processed > max_frames:
                break

            timestamp_seconds = frame_index / fps
            detections = vision.track_frame(frame)

            for det in detections:
                track_id = det.get("track_id")
                if track_id is None:
                    continue
                cx, cy = det["center"]
                event = counter.update(track_id, cx, cy, width, height, frame_index)
                if not event:
                    continue

                vehicle_type = det["class"]
                lane = int(event["lane_id"])
                interval = int(timestamp_seconds // interval_seconds)
                direction = event["direction"]

                interval_groups[(interval, lane, vehicle_type, direction)] += 1
                interval_totals[interval] += 1
                lane_interval_totals[(interval, lane)] += 1
                class_counts[vehicle_type] += 1
                direction_counts[direction] += 1
                lane_counts[lane] += 1
                crossings.append(
                    VehicleCrossing(
                        job_id=job.id,
                        track_id=track_id,
                        vehicle_type=vehicle_type,
                        confidence=det.get("confidence"),
                        direction=direction,
                        lane_id=lane,
                        frame_index=frame_index,
                        timestamp_seconds=round(timestamp_seconds, 3),
                        center_x=cx,
                        center_y=cy,
                    )
                )

            counter.age_out(frame_index)
            annotated = vision.annotate_frame(frame, detections, counter.config())
            writer.write(annotated)

            if not preview_saved or (detections and not preview_with_detection):
                cv2.imwrite(str(preview_path), annotated, [int(cv2.IMWRITE_JPEG_QUALITY), 82])
                preview_saved = True
                preview_with_detection = bool(detections)

            if processed % 30 == 0:
                job.processed_frames = processed
                job.total_vehicles = sum(class_counts.values())
                db.commit()

        cap.release()
        writer.release()

        if not preview_saved:
            raise ValueError("No frames could be read from the video")

        if crossings:
            db.add_all(crossings)

        observation_rows = 0
        for (interval, lane, vehicle_type, direction), count in sorted(interval_groups.items()):
            db.add(
                VehicleObservation(
                    job_id=job.id,
                    road_id=job.road_id,
                    lane_id=lane,
                    vehicle_type=vehicle_type,
                    direction=direction,
                    vehicle_count=count,
                    total_count=interval_totals[interval],
                    window_start=base_time + timedelta(seconds=interval * interval_seconds),
                    window_seconds=interval_seconds,
                )
            )
            observation_rows += 1

        congestion_rows = 0
        interval_summaries = []
        for interval in sorted(interval_totals):
            total = int(interval_totals[interval])
            result = classify_congestion(total, capacity)
            window_start = base_time + timedelta(seconds=interval * interval_seconds)
            db.add(
                CongestionRecord(
                    job_id=job.id,
                    road_id=job.road_id,
                    lane_id=None,
                    total_count=total,
                    capacity=capacity,
                    density_ratio=result["density_ratio"],
                    congestion_level=result["level"],
                    reason=result["reason"],
                    window_start=window_start,
                )
            )
            congestion_rows += 1
            interval_summaries.append(
                {
                    "interval_index": interval,
                    "window_start": window_start.isoformat(),
                    "count": total,
                    "congestion_level": result["level"],
                    "density_ratio": result["density_ratio"],
                    "reason": result["reason"],
                }
            )
            for (lane_interval, lane), lane_count in lane_interval_totals.items():
                if lane_interval != interval:
                    continue
                lane_result = classify_congestion(lane_count, capacity)
                db.add(
                    CongestionRecord(
                        job_id=job.id,
                        road_id=job.road_id,
                        lane_id=lane,
                        total_count=int(lane_count),
                        capacity=capacity,
                        density_ratio=lane_result["density_ratio"],
                        congestion_level=lane_result["level"],
                        reason=f"Lane {lane}: {lane_result['reason']}",
                        window_start=window_start,
                    )
                )
                congestion_rows += 1

        total_vehicles = sum(class_counts.values())
        intervals_observed = max(1, len(interval_totals))
        overall_capacity = capacity * intervals_observed
        overall = classify_congestion(total_vehicles, overall_capacity)
        peak_interval = max(interval_summaries, key=lambda row: row["count"]) if interval_summaries else None

        summary = {
            "total_vehicles": total_vehicles,
            "counts_by_class": dict(class_counts),
            "counts_by_direction": dict(direction_counts),
            "counts_by_lane": {str(k): v for k, v in sorted(lane_counts.items())},
            "intervals_observed": len(interval_totals),
            "interval_seconds": interval_seconds,
            "average_per_interval": round(total_vehicles / intervals_observed, 2),
            "peak_interval": peak_interval,
            "overall_congestion": overall,
            "intervals": interval_summaries,
            "line": counter.config(),
            "capacity_per_interval": capacity,
            "observations_saved": observation_rows,
            "crossings_saved": len(crossings),
            "congestion_records_saved": congestion_rows,
            "detector": vision.model_info(),
            "frames_processed": processed,
            "frame_stride": stride,
            "max_frames": max_frames,
            "truncated": processed >= max_frames and (reported_frames == 0 or processed < reported_frames),
        }

        job.status = "completed"
        job.processed_frames = processed
        job.total_vehicles = total_vehicles
        job.summary_json = json.dumps(summary)
        job.preview_path = str(preview_path) if preview_path.exists() else None
        job.output_path = str(output_path) if output_path.exists() else None
        job.finished_at = _utcnow()
        db.commit()

    except Exception as exc:  # noqa: BLE001 - job status must capture any failure
        db.rollback()
        job = db.get(VideoJob, job_id)
        if job is not None:
            job.status = "failed"
            job.error = str(exc)[:2000]
            job.finished_at = _utcnow()
            db.commit()
    finally:
        db.close()
