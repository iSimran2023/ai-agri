from fastapi import APIRouter, HTTPException

from app.schemas.prediction import TrainRequest, TrainResponse
from app.training.trainer import train

router = APIRouter()


@router.post("/train", response_model=TrainResponse)
def train_model(payload: TrainRequest):
    """Train (or retrain) one model for one crop/market and save it to disk."""
    order = tuple(int(x) for x in payload.order.split(",")) if payload.order else None
    try:
        result = train(
            payload.model_name,
            payload.csv_path,
            payload.crop_id,
            payload.market_id,
            payload.horizon,
            order,
        )
    except (ValueError, FileNotFoundError) as e:
        raise HTTPException(status_code=400, detail=str(e))
    return result
