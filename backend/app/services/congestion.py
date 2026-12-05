"""Transparent observation-based congestion classification.

Unlike the SADG dashboard (which uses train-target quantiles of a normalized index),
camera observations are actual vehicle counts. Classification here is explicitly a
capacity ratio:
    ratio = observed_count / capacity
    low < 0.35 <= moderate < 0.65 <= high < 0.85 <= severe
"""

from __future__ import annotations

LEVELS = ("low", "moderate", "high", "severe")
LEVEL_LABELS = {"low": "Low", "moderate": "Moderate", "high": "High", "severe": "Severe"}
DEFAULT_THRESHOLDS = (0.35, 0.65, 0.85)


def classify_congestion(
    count: int,
    capacity: int,
    thresholds: tuple[float, float, float] = DEFAULT_THRESHOLDS,
) -> dict:
    capacity = max(1, int(capacity))
    count = max(0, int(count))
    ratio = count / capacity
    low_cut, high_cut, severe_cut = thresholds

    if ratio < low_cut:
        level = "low"
        band = f"below {low_cut:.0%} of capacity"
    elif ratio < high_cut:
        level = "moderate"
        band = f"between {low_cut:.0%} and {high_cut:.0%} of capacity"
    elif ratio < severe_cut:
        level = "high"
        band = f"between {high_cut:.0%} and {severe_cut:.0%} of capacity"
    else:
        level = "severe"
        band = f"at or above {severe_cut:.0%} of capacity"

    reason = (
        f"{count} counted vehicles against a configured capacity of {capacity} "
        f"for this interval -> density ratio {ratio:.3f}, which is {band}."
    )
    return {
        "level": level,
        "label": LEVEL_LABELS[level],
        "count": count,
        "capacity": capacity,
        "density_ratio": round(ratio, 4),
        "thresholds": {
            "low_below": low_cut,
            "moderate_below": high_cut,
            "severe_at_or_above": severe_cut,
        },
        "reason": reason,
        "method": "capacity_ratio",
    }


def aggregate_level(counts: list[int], capacity: int) -> dict:
    total = int(sum(counts))
    return classify_congestion(total, capacity)
