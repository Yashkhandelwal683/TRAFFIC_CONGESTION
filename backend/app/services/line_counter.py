"""Configurable virtual counting line with direction and lane assignment.

The counter is intentionally deterministic: a track is counted at most once, and only
after its centre moves at least `min_delta` pixels across the configured line.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass
class _TrackState:
    side: str | None
    counted: bool
    last_frame: int


class VirtualLineCounter:
    def __init__(
        self,
        orientation: str = "horizontal",
        position: float = 0.5,
        lane_count: int = 3,
        min_delta: float = 4.0,
        max_age_frames: int = 90,
        one_per_track: bool = True,
    ) -> None:
        if orientation not in ("horizontal", "vertical"):
            raise ValueError("orientation must be 'horizontal' or 'vertical'")
        if not 0.0 <= float(position) <= 1.0:
            raise ValueError("line position must be within 0..1")
        self.orientation = orientation
        self.position = float(position)
        self.lane_count = max(1, int(lane_count))
        self.min_delta = float(min_delta)
        self.max_age_frames = int(max_age_frames)
        self.one_per_track = bool(one_per_track)
        self._tracks: dict[int, _TrackState] = {}

    def _geometry(self, cx: float, cy: float, width: int, height: int):
        if self.orientation == "horizontal":
            line = self.position * height
            return cy - line, ("above" if cy < line else "below")
        line = self.position * width
        return cx - line, ("left" if cx < line else "right")

    @staticmethod
    def _direction(orientation: str, previous: str, current: str) -> str:
        if orientation == "horizontal":
            return "towards_bottom" if previous == "above" else "towards_top"
        return "left_to_right" if previous == "left" else "right_to_left"

    def _lane(self, cx: float, cy: float, width: int, height: int) -> int:
        if self.orientation == "horizontal":
            band = max(1.0, width / self.lane_count)
            lane = int(cx // band)
        else:
            band = max(1.0, height / self.lane_count)
            lane = int(cy // band)
        return max(0, min(self.lane_count - 1, lane))

    def update(
        self,
        track_id: int,
        cx: float,
        cy: float,
        width: int,
        height: int,
        frame_index: int,
    ) -> dict | None:
        distance, side = self._geometry(cx, cy, width, height)
        state = self._tracks.get(track_id)
        if state is None:
            # Wait until the vehicle is clearly on one side before arming the line.
            if abs(distance) < self.min_delta:
                return None
            self._tracks[track_id] = _TrackState(side=side, counted=False, last_frame=frame_index)
            return None

        state.last_frame = frame_index
        if abs(distance) < self.min_delta:
            return None

        previous = state.side
        state.side = side
        if previous is None or previous == side:
            return None
        if self.one_per_track and state.counted:
            return None

        state.counted = True
        return {
            "track_id": int(track_id),
            "direction": self._direction(self.orientation, previous, side),
            "lane_id": self._lane(cx, cy, width, height),
            "frame_index": int(frame_index),
            "center_x": round(float(cx), 1),
            "center_y": round(float(cy), 1),
        }

    def age_out(self, frame_index: int) -> None:
        stale = [
            track_id
            for track_id, state in self._tracks.items()
            if frame_index - state.last_frame > self.max_age_frames
        ]
        for track_id in stale:
            self._tracks.pop(track_id, None)

    @property
    def active_tracks(self) -> int:
        return len(self._tracks)

    def config(self) -> dict:
        return {
            "orientation": self.orientation,
            "position": self.position,
            "lane_count": self.lane_count,
            "min_delta_px": self.min_delta,
            "one_per_track": self.one_per_track,
        }
