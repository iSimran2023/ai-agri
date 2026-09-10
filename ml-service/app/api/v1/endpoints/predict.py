from fastapi import APIRouter, HTTPException

from app.prediction.predictor import ModelNotFound, predict
from app.schemas.prediction import PredictionRequest, PredictionResponse

router = APIRouter()


@router.post("/predict", response_model=PredictionResponse)
def predict_price(payload: PredictionRequest):
    """Forecast `horizon` days ahead for one crop from its saved model."""
    try:
        return predict(payload.crop_id, payload.market_id, payload.horizon, payload.model_name)
    except ModelNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))
