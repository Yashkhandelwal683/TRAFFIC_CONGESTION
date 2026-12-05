"""Advisory forecasting for camera-derived vehicle counts.

This is deliberately NOT presented as a trained 15/30-minute ML model. It aggregates
saved observations into equal intervals and extrapolates with a weighted moving
average plus a short linear trend. It exists so the dashboard can compare the next
few intervals against the last observed interval, and it is labelled as advisory
everywhere.
"""

from __future__ import annotations

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models import VehicleObservation


def forecast_counts(counts: list[float], horizon: int = 3, window_seconds: int = 60) -> dict:
    horizon = max(1, min(int(horizon), 12))
    series = [max(0.0, float(c)) for c in counts if c is not None]
    baseline = round(series[-1], 2) if series else 0.0

    if not series:
        return {
            "method": "insufficient_history",
            "advisory": True,
            "window_seconds": window_seconds,
            "history": [],
            "baseline_next": baseline,
            "predictions": [],
            "trend": "unknown",
            "note": "No saved observations are available for this road yet.",
        }

    recent = series[-3:]
    weights = [0.5, 0.3, 0.2][-len(recent):]
    weight_sum = sum(weights)
    wma = sum(v * w for v, w in zip(recent, weights)) / weight_sum

    window = series[-6:]
    if len(window) >= 2:
        n = len(window)
        mean_x = (n - 1) / 2
        mean_y = sum(window) / n
        numerator = sum((i - mean_x) * (y - mean_y) for i, y in enumerate(window))
        denominator = sum((i - mean_x) ** 2 for i in range(n))
        slope = numerator / denominator if denominator else 0.0
    else:
        slope = 0.0

    predictions = []
    for step in range(1, horizon + 1):
        value = max(0.0, wma + slope * step)
        predictions.append(
            {
                "step": step,
                "window_start_offset_seconds": step * window_seconds,
                "predicted_count": round(value, 2),
            }
        )

    if slope > 0.5:
        trend = "rising"
    elif slope < -0.5:
        trend = "falling"
    else:
        trend = "stable"

    return {
        "method": "weighted_moving_average_with_linear_trend",
        "advisory": True,
        "window_seconds": window_seconds,
        "history": [round(v, 2) for v in series],
        "baseline_next": baseline,
        "last_weighted_average": round(wma, 2),
        "trend_slope_per_interval": round(slope, 3),
        "trend": trend,
        "predictions": predictions,
        "note": (
            "Advisory extrapolation from stored camera counts, not a calibrated ML forecast. "
            "Predictive accuracy is not claimed without a continuous labelled observation history."
        ),
    }


def observation_series(db: Session, road_id: str, job_id: int | None = None) -> list[dict]:
    query = db.query(
        VehicleObservation.window_start,
        func.sum(VehicleObservation.vehicle_count).label("count"),
    ).filter(VehicleObservation.road_id == road_id)
    if job_id is not None:
        query = query.filter(VehicleObservation.job_id == job_id)
    rows = (
        query.filter(VehicleObservation.window_start.isnot(None))
        .group_by(VehicleObservation.window_start)
        .order_by(VehicleObservation.window_start.asc())
        .all()
    )
    return [
        {
            "window_start": row.window_start.isoformat() if row.window_start else None,
            "count": int(row.count or 0),
        }
        for row in rows
    ]


def forecast_for_road(
    db: Session,
    road_id: str,
    horizon: int = 3,
    job_id: int | None = None,
    window_seconds: int = 60,
) -> dict:
    series = observation_series(db, road_id, job_id=job_id)
    result = forecast_counts([point["count"] for point in series], horizon, window_seconds)
    result["road_id"] = road_id
    result["job_id"] = job_id
    result["history_points"] = series
    return result
