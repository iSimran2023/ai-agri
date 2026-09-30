import logging
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeoutError

from fastapi import APIRouter, HTTPException

from app.core.config import settings
from app.prediction.predictor import ModelNotFound, list_models, predict
from app.schemas.prediction import PredictionRequest, PredictionResponse

logger = logging.getLogger(__name__)
router = APIRouter()

# Bounded pool so a slow SARIMA fit-less forecast (still a statsmodels call)
# can be timed out without blocking the whole process; forecasting from an
# already-trained artifact is normally sub-second, so the timeout only ever
# trips on a genuinely stuck call.
_executor = ThreadPoolExecutor(max_workers=8, thread_name_prefix="predict")


@router.post("/predict", response_model=PredictionResponse)
def predict_price(payload: PredictionRequest):
    """Forecast `horizon` days ahead for one crop.

    Default behavior (no model_name given): resolve and load the currently
    selected production model (app.services.model_selection) for this
    crop/market, apply the same preprocessing/feature pipeline it was trained
    with, and generate the forecast. Passing model_name overrides the
    selection for experimentation/admin use.
    """
    started = time.perf_counter()
    log_ctx = {
        "crop_id": payload.crop_id,
        "market_id": payload.market_id,
        "horizon": payload.horizon,
        "model_name": payload.model_name,
    }

    future = _executor.submit(predict, payload.crop_id, payload.market_id, payload.horizon, payload.model_name)
    try:
        result = future.result(timeout=settings.predict_timeout_seconds)
    except FutureTimeoutError:
        future.cancel()
        logger.error("predict timed out after %.1fs: %s", settings.predict_timeout_seconds, log_ctx)
        raise HTTPException(status_code=504, detail="prediction timed out")
    except ModelNotFound as e:
        logger.warning("predict: model not found: %s (%s)", e, log_ctx)
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        logger.warning("predict: invalid request: %s (%s)", e, log_ctx)
        raise HTTPException(status_code=400, detail=str(e))
    except Exception:
        # Never leak internals (file paths, stack traces) to the client —
        # log the real exception server-side, return a generic 500.
        logger.exception("predict: unexpected failure (%s)", log_ctx)
        raise HTTPException(status_code=500, detail="prediction failed")

    logger.info("predict ok in %.3fs: %s -> model=%s", time.perf_counter() - started, log_ctx, result["model_name"])
    return result


@router.get("/models")
def list_trained_models():
    """Which (crop, market) pairs can actually be predicted, so a caller can
    offer only those instead of discovering the gap as a 404."""
    return list_models()
