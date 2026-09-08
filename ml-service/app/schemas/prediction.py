from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, Field


class PredictionRequest(BaseModel):
    crop_id: int
    market_id: Optional[int] = None  # required only when a crop has several trained markets
    horizon: int = Field(7, ge=1, le=30)


class PredictionResponse(BaseModel):
    crop_id: int
    market_id: int
    current_price: float
    predicted_price: float
    trend: Literal["up", "down", "stable"]
    change_pct: float
    confidence: float
    volatility_pct: float
    forecast_date: date
    as_of: date
    holdout_mae: float
    model_version: str
