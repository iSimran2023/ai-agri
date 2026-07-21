from datetime import date

from pydantic import BaseModel


class PredictionRequest(BaseModel):
    crop_id: str
    market_id: str
    target_date: date


class PredictionResponse(BaseModel):
    crop_id: str
    market_id: str
    target_date: date
    predicted_price: float
    confidence_score: float
    model_version: str
