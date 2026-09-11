"""Internal/admin visibility into the model-selection architecture: what's
trained, how it scored, and which model production is currently using.

Not authenticated — this router is meant to sit behind whatever network
boundary/API gateway keeps "internal" endpoints internal (matching this
service having no auth layer anywhere else yet). It never returns filesystem
paths, only crop/market/model identifiers and evaluation metrics.
"""

import logging
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app.schemas.prediction import AdminModelsResponse
from app.services.model_selection import list_selections, list_trained_models

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/admin")


@router.get("/models", response_model=AdminModelsResponse)
def list_models(crop_id: Optional[int] = Query(None, gt=0), market_id: Optional[int] = Query(None, gt=0)):
    """Every trained model's evaluation metrics, plus the currently-selected
    production model per crop/market. Optionally filter by crop_id/market_id."""
    try:
        models = list_trained_models()
        selections = list_selections()
    except Exception:
        logger.exception("admin/models: failed to read model store")
        raise HTTPException(status_code=500, detail="could not load model registry")

    if crop_id is not None:
        models = [m for m in models if m["crop_id"] == crop_id]
        selections = [s for s in selections if s["crop_id"] == crop_id]
    if market_id is not None:
        models = [m for m in models if m["market_id"] == market_id]
        selections = [s for s in selections if s["market_id"] == market_id]

    return {"models": models, "selections": selections}
