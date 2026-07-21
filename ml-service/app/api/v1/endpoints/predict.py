from fastapi import APIRouter

from app.schemas.prediction import PredictionRequest, PredictionResponse

router = APIRouter()


@router.post("/predict", response_model=PredictionResponse)
def predict_price(payload: PredictionRequest):
    """Placeholder prediction endpoint — returns a stub response until a trained model is wired in."""
    return PredictionResponse(
        crop_id=payload.crop_id,
        market_id=payload.market_id,
        target_date=payload.target_date,
        predicted_price=0.0,
        confidence_score=0.0,
        model_version="placeholder",
    )
