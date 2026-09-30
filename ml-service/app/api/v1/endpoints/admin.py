"""Internal/admin visibility into the model-selection architecture: what's
trained, how it scored, and which model production is currently using. Also
the manual "Train Models" admin operation (controlled retraining workflow).

Not authenticated — this router is meant to sit behind whatever network
boundary/API gateway keeps "internal" endpoints internal (matching this
service having no auth layer anywhere else yet). It never returns filesystem
paths, only crop/market/model identifiers and evaluation metrics.
"""

import logging
import os
import tempfile
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeoutError
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app.core.config import settings
from app.schemas.prediction import AdminModelsResponse, RetrainRequest, TrainingResultRecord
from app.services.model_selection import list_selections, list_trained_models
from app.training.pipeline import list_training_runs, run_training

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/admin")

# Training runs one at a time in a worker thread so a slow SARIMA grid search
# can be timed out without blocking the process — same pattern as /predict.
_executor = ThreadPoolExecutor(max_workers=2, thread_name_prefix="train")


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


def _train_on_upload(crop_id: int, market_id: int, csv_data: str, horizon: int):
    # The pipeline reads a file path; the temp file lives exactly as long as
    # the worker thread needs it (which can outlast a request timeout).
    with tempfile.NamedTemporaryFile("w", suffix=".csv", delete=False, encoding="utf-8") as f:
        f.write(csv_data)
    try:
        return run_training(crop_id, market_id, f.name, horizon)
    finally:
        os.unlink(f.name)


@router.post("/train", response_model=TrainingResultRecord)
def train_models(payload: RetrainRequest):
    """Manual 'Train Models' operation: run the full controlled retraining
    workflow (dataset -> validate -> preprocess -> train ARIMA/SARIMA/XGBoost
    -> evaluate -> compare with the current production model -> deploy only
    if genuinely better). Not scheduled — this endpoint is the trigger.

    Always returns 200 with a TrainingResultRecord: a run that trained fine
    but did not beat production is a successful, informative result, not an
    HTTP error. Only a genuinely unexpected failure raises.
    """
    logger.info("admin/train: starting crop_id=%s market_id=%s horizon=%s", payload.crop_id, payload.market_id, payload.horizon)
    future = _executor.submit(_train_on_upload, payload.crop_id, payload.market_id, payload.csv_data, payload.horizon)
    try:
        record = future.result(timeout=settings.train_timeout_seconds)
    except FutureTimeoutError:
        future.cancel()
        logger.error("admin/train: timed out after %.0fs (crop_id=%s market_id=%s)", settings.train_timeout_seconds, payload.crop_id, payload.market_id)
        raise HTTPException(status_code=504, detail="training timed out")
    except Exception:
        logger.exception("admin/train: unexpected failure (crop_id=%s market_id=%s)", payload.crop_id, payload.market_id)
        raise HTTPException(status_code=500, detail="training failed unexpectedly")

    logger.info(
        "admin/train: finished run %s status=%s deployed=%s selected=%s",
        record["run_id"], record["training_status"], record["deployed"], record["selected_model"],
    )
    return record


@router.get("/training-runs", response_model=list[dict])
def training_runs(crop_id: Optional[int] = Query(None, gt=0), market_id: Optional[int] = Query(None, gt=0)):
    """Past training result records for this crop/market, newest first."""
    try:
        return list_training_runs(crop_id, market_id)
    except Exception:
        logger.exception("admin/training-runs: failed to read training run history")
        raise HTTPException(status_code=500, detail="could not load training run history")
