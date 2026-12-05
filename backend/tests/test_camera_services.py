from app.services.congestion import classify_congestion
from app.services.line_counter import VirtualLineCounter
from app.services.observation_forecast import forecast_counts
from app.services.signal_sim import simulate


def test_horizontal_line_counts_once_with_direction_and_lane():
    counter = VirtualLineCounter(orientation="horizontal", position=0.5, lane_count=2, min_delta=2)
    assert counter.update(1, 75, 10, 100, 100, 0) is None
    assert counter.update(1, 75, 40, 100, 100, 1) is None
    event = counter.update(1, 75, 90, 100, 100, 2)
    assert event is not None
    assert event["direction"] == "towards_bottom"
    assert event["lane_id"] == 1
    assert counter.update(1, 75, 95, 100, 100, 3) is None


def test_vertical_line_direction_and_reverse_track():
    counter = VirtualLineCounter(orientation="vertical", position=0.5, lane_count=2, min_delta=2)
    assert counter.update(7, 10, 25, 100, 100, 0) is None
    event = counter.update(7, 90, 25, 100, 100, 1)
    assert event["direction"] == "left_to_right"
    assert event["lane_id"] == 0

    assert counter.update(8, 90, 75, 100, 100, 2) is None
    reverse = counter.update(8, 10, 75, 100, 100, 3)
    assert reverse["direction"] == "right_to_left"
    assert reverse["lane_id"] == 1


def test_line_counter_does_not_arm_near_line_or_age_cleans_tracks():
    counter = VirtualLineCounter(orientation="horizontal", position=0.5, min_delta=10)
    assert counter.update(1, 50, 50, 100, 100, 0) is None
    assert counter.active_tracks == 0
    assert counter.update(2, 50, 10, 100, 100, 1) is None
    assert counter.active_tracks == 1
    counter.age_out(200)
    assert counter.active_tracks == 0


def test_congestion_threshold_boundaries():
    assert classify_congestion(34, 100)["level"] == "low"
    assert classify_congestion(35, 100)["level"] == "moderate"
    assert classify_congestion(64, 100)["level"] == "moderate"
    assert classify_congestion(65, 100)["level"] == "high"
    assert classify_congestion(84, 100)["level"] == "high"
    assert classify_congestion(85, 100)["level"] == "severe"
    result = classify_congestion(80, 100)
    assert "density ratio" in result["reason"]
    assert result["method"] == "capacity_ratio"


def test_signal_simulation_respects_cycle_and_bounds():
    result = simulate(
        [
            {"name": "north", "vehicle_count": 50},
            {"name": "east", "vehicle_count": 20},
            {"name": "south", "vehicle_count": 10},
            {"name": "west", "vehicle_count": 5},
        ],
        cycle_seconds=90,
        lost_time_seconds=12,
        min_green_seconds=8,
        max_green_seconds=60,
    )
    allocation = result["after"]["allocation"]
    assert abs(sum(row["recommended_green_seconds"] for row in allocation) - result["effective_green_seconds"]) < 0.2
    for row in allocation:
        assert 8 <= row["recommended_green_seconds"] <= 60
    assert allocation[0]["recommended_green_seconds"] > allocation[-1]["recommended_green_seconds"]
    assert result["before"]["strategy"] == "equal_split"
    assert result["advisory"] is True


def test_signal_zero_demand_uses_equal_split():
    result = simulate([{"name": "a", "vehicle_count": 0}, {"name": "b", "vehicle_count": 0}])
    greens = [row["recommended_green_seconds"] for row in result["after"]["allocation"]]
    assert greens[0] == greens[1]


def test_forecast_rising_series_and_empty_series():
    rising = forecast_counts([10, 12, 14, 16, 18, 20], horizon=3, window_seconds=60)
    assert rising["trend"] == "rising"
    assert [row["predicted_count"] for row in rising["predictions"]] == sorted(
        row["predicted_count"] for row in rising["predictions"]
    )
    assert rising["advisory"] is True

    empty = forecast_counts([], horizon=3)
    assert empty["method"] == "insufficient_history"
    assert empty["predictions"] == []
