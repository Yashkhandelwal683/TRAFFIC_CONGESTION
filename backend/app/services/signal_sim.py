"""Advisory traffic-signal timing simulation.

This does not control real traffic lights. It takes observed/computed approach counts
and allocates green time proportionally to demand within a fixed cycle, with explicit
minimum/maximum green constraints. Before = equal split; after = demand-weighted.
"""

from __future__ import annotations


def _allocate(counts: list[int], effective_green: float, min_green: float, max_green: float) -> list[float]:
    n = len(counts)
    total = float(sum(counts))
    if n == 0:
        return []
    if total <= 0:
        return [round(effective_green / n, 2)] * n

    target = [effective_green * (c / total) for c in counts]
    allocation = [max(min_green, min(max_green, t)) for t in target]

    for _ in range(12):
        used = sum(allocation)
        remaining = effective_green - used
        if abs(remaining) < 0.05:
            break
        if remaining > 0:
            adjustable = [i for i, a in enumerate(allocation) if a < max_green - 1e-9]
        else:
            adjustable = [i for i, a in enumerate(allocation) if a > min_green + 1e-9]
        if not adjustable:
            break
        share = remaining / len(adjustable)
        for i in adjustable:
            allocation[i] = max(min_green, min(max_green, allocation[i] + share))

    return [round(a, 2) for a in allocation]


def simulate(
    approaches: list[dict],
    cycle_seconds: float = 90.0,
    lost_time_seconds: float = 12.0,
    min_green_seconds: float = 8.0,
    max_green_seconds: float = 90.0,
) -> dict:
    if not approaches:
        raise ValueError("at least one approach is required")

    cycle = max(30.0, min(float(cycle_seconds), 240.0))
    lost = max(0.0, min(float(lost_time_seconds), cycle - 10.0))
    effective = cycle - lost
    n = len(approaches)

    min_green = max(1.0, float(min_green_seconds))
    if min_green * n > effective:
        min_green = effective / n
    max_green = max(min_green, min(float(max_green_seconds), effective))

    counts = [max(0, int(a.get("vehicle_count", 0))) for a in approaches]
    names = [str(a.get("name") or f"approach-{i + 1}") for i, a in enumerate(approaches)]
    total = sum(counts)

    baseline = round(effective / n, 2)
    if total <= 0:
        after = [round(effective / n, 2)] * n
    else:
        after = _allocate(counts, effective, min_green, max_green)

    rows = []
    for name, count, green in zip(names, counts, after):
        share = (count / total) if total else 0.0
        change = round(green - baseline, 2)
        rows.append(
            {
                "approach": name,
                "vehicle_count": count,
                "demand_share": round(share, 4),
                "baseline_green_seconds": baseline,
                "recommended_green_seconds": green,
                "change_seconds": change,
                "explanation": (
                    f"{name} carries {count} counted vehicles ({share:.1%} of demand); "
                    f"green changes from {baseline:.1f}s (equal split) to {green:.1f}s "
                    f"({change:+.1f}s) under demand-weighted allocation."
                ),
            }
        )

    return {
        "method": "demand_weighted_green_allocation",
        "advisory": True,
        "cycle_seconds": cycle,
        "lost_time_seconds": lost,
        "effective_green_seconds": round(effective, 2),
        "min_green_seconds": round(min_green, 2),
        "max_green_seconds": round(max_green, 2),
        "total_vehicles": total,
        "before": {
            "strategy": "equal_split",
            "green_seconds_per_approach": baseline,
            "allocation": [{"approach": name, "green_seconds": baseline} for name in names],
        },
        "after": {
            "strategy": "demand_weighted",
            "allocation": rows,
        },
        "explanation": (
            f"Demand-weighted allocation inside a {cycle:.0f}s cycle with {lost:.0f}s lost time. "
            "Recommendation is advisory only; it does not actuate a real signal controller."
        ),
    }
