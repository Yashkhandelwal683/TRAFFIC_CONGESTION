"""FastAPI router exposing the real dataset rows and the trained traffic model."""

from __future__ import annotations

import re

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.services import ml_state

router = APIRouter(prefix="/api/ml", tags=["traffic-ml"])

LAG_KEYS = [f"feature_{i}" for i in range(10)]
LAG_RE = re.compile(r"^feature_([0-9])$")


class PredictBody(BaseModel):
    location_id: int = Field(ge=0, le=35)
    split: str = Field(pattern="^(train|test)$")
    sample_index: int = Field(ge=0)
    overrides: dict[str, float] = Field(default_factory=dict)


def _row_error(detail: str, status: int = 404) -> HTTPException:
    return HTTPException(status_code=status, detail=detail)


@router.get("/info")
def get_info():
    return ml_state.info()


@router.get("/summary")
def get_summary(split: str = Query(default="test", pattern="^(all|train|test)$")):
    return ml_state.summary(split)


@router.get("/analytics")
def get_analytics(
    split: str = Query(default="test", pattern="^(all|train|test)$"),
    location_id: int | None = Query(default=None, ge=0, le=35),
):
    return ml_state.analytics(split, location_id)


@router.get("/history")
def get_history(
    split: str | None = Query(default=None, pattern="^(all|train|test)$"),
    location_id: int | None = Query(default=None, ge=0, le=35),
    level: str | None = Query(default=None, pattern="^(low|moderate|high|severe)$"),
    order: str = Query(default="desc", pattern="^(asc|desc)$"),
    limit: int = Query(default=300, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    sort: str = Query(default="sample_index", pattern="^(volume|sample_index|location_id|split)$"),
    search: str | None = Query(default=None, max_length=40),
):
    if offset > 50000:
        raise _row_error("offset too large", 422)
    return ml_state.history(
        split, location_id, level, order, limit, offset, sort=sort, search=search
    )


@router.get("/samples")
def get_samples(
    location_id: int = Query(ge=0, le=35),
    split: str = Query(default="test", pattern="^(train|test)$"),
    limit: int = Query(default=120, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    ml_state.ensure_loaded()
    df = ml_state.CACHE["df"]
    exists = ((df["location_id"] == location_id) & (df["split"] == split)).any()
    if not exists:
        raise _row_error(f"unknown location/split combination: {location_id}/{split}")
    return ml_state.samples(location_id, split, limit, offset)


@router.post("/predict")
def post_predict(body: PredictBody):
    for key, value in body.overrides.items():
        if not LAG_RE.match(key) or key not in LAG_KEYS:
            raise _row_error(
                f"overrides may only target lag features {LAG_KEYS[0]}..{LAG_KEYS[-1]} (most recent volumes), got '{key}'",
                422,
            )
        if not (0.0 <= value <= 1.0):
            raise _row_error(f"override for {key} must be within the dataset's 0–1 index scale, got {value}", 422)

    ml_state.ensure_loaded()
    result = ml_state.predict(body.location_id, body.split, body.sample_index, body.overrides)
    if result.get("error") == "row_not_found":
        raise _row_error(
            f"dataset window not found for split={body.split} location={body.location_id} sample_index={body.sample_index}"
        )
    if result.get("error") == "model_artifacts_missing":
        raise HTTPException(
            status_code=503,
            detail="Trained model artifacts are missing. Run backend/ml/train_model.py first.",
        )
    return result


@router.get("/model-info")
def get_model_info():
    data = ml_state.info()
    return {"model": data["model"], "thresholds": data["thresholds"], "feature_blocks": data["feature_blocks"]}
