from datetime import date
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class PredictionRequest(BaseModel):
    # Accepts either the original snake_case body (crop_id, market_id, model_name)
    # or the camelCase form (cropId, marketId, modelName) — populate_by_name keeps
    # both working so existing callers don't break.
    model_config = ConfigDict(populate_by_name=True, protected_namespaces=())

    crop_id: int = Field(..., gt=0, alias="cropId")
    market_id: Optional[int] = Field(None, gt=0, alias="marketId")  # required only when a crop has several trained markets
    horizon: int = Field(7, ge=1, le=30)
    # optional manual override — required only when several algorithms are trained
    # for this crop/market and the caller wants a specific one instead of the
    # currently-selected production model
    model_name: Optional[Literal["arima", "sarima", "xgboost"]] = Field(None, alias="modelName")


class TrainRequest(BaseModel):
    crop_id: int
    market_id: int
    model_name: Literal["arima", "sarima", "xgboost"] = "arima"
    horizon: int = Field(7, ge=1, le=30)
    csv_path: str = "datasets/prices.csv"
    order: Optional[str] = Field(
        None, description="ARIMA only — skip the AIC search, e.g. '1,1,1'. SARIMA always auto-selects."
    )


class TrainResponse(BaseModel):
    model_name: str
    params: dict
    selection: dict  # how those params were chosen (auto-search details, or "user-specified")
    feature_version: Optional[str] = None  # engineered-feature schema version (XGBoost only; None for ARIMA/SARIMA)
    metrics: dict
    model_path: str


class ForecastPoint(BaseModel):
    date: date
    predicted_price: float
    lower: Optional[float] = None  # forecast interval — genuinely produced by the model, not synthetic
    upper: Optional[float] = None


class PredictionResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    crop_id: int
    market_id: int
    horizon: int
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
    model_name: str = "arima"  # defaults to "arima" for artifacts trained before this field existed
    feature_version: Optional[str] = None  # None for ARIMA/SARIMA and pre-refactor artifacts
    training_period: Optional[List[date]] = None  # [start, end] of the data the model was trained on
    forecast: List[ForecastPoint] = []  # one point per day of the requested horizon, oldest first


class EvaluationPoint(BaseModel):
    """One real holdout observation: what the model predicted for a day
    already in the test window, next to what the price actually was."""

    date: str
    actual: float
    predicted: float


class ModelInfo(BaseModel):
    """One trained algorithm's evaluation record — no filesystem paths."""

    model_config = ConfigDict(protected_namespaces=())

    model_name: str
    crop_id: int
    market_id: int
    n_obs: int
    mae: float
    rmse: float
    mape: Optional[float] = None
    evaluation_period: Optional[str] = None
    training_period: Optional[List[str]] = None  # [start, end] of the historical data the model was trained on
    trained_at: Optional[str] = None
    evaluation_points: List[EvaluationPoint] = []  # real per-day actual-vs-predicted, for charting — never synthetic


class ModelSelectionInfo(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    crop_id: int
    market_id: int
    selected_model: str
    metric: str
    mae: float
    rmse: float
    mape: Optional[float] = None
    evaluation_period: Optional[str] = None
    training_period: Optional[List[str]] = None
    trained_at: Optional[str] = None


class AdminModelsResponse(BaseModel):
    models: List[ModelInfo]
    selections: List[ModelSelectionInfo]


class RetrainRequest(BaseModel):
    """Trigger the controlled retraining workflow for one crop/market —
    the manual 'Train Models' admin operation. No dataset upload here: it
    retrains from the currently configured dataset file (or csv_path, for
    pointing at an updated one)."""

    model_config = ConfigDict(populate_by_name=True, protected_namespaces=())

    crop_id: int = Field(..., gt=0, alias="cropId")
    market_id: int = Field(..., gt=0, alias="marketId")
    horizon: int = Field(7, ge=1, le=30)
    csv_path: Optional[str] = Field(None, alias="csvPath", description="defaults to the configured dataset path")


class ModelMetricsOut(BaseModel):
    mae: float
    rmse: float
    mape: Optional[float] = None
    holdout_days: Optional[int] = None


class TrainingErrorOut(BaseModel):
    stage: str
    message: str


class PreviousProductionModelOut(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    model: str
    mae: float
    rmse: float
    mape: Optional[float] = None


class TrainingResultRecord(BaseModel):
    """One retraining run, start to finish — training date, dataset period,
    what was trained and how it scored, what (if anything) got deployed, and
    why, so 'why is production still the old model' is always answerable."""

    model_config = ConfigDict(protected_namespaces=())

    run_id: str
    training_date: str
    crop_id: int
    market_id: int
    dataset_period: Optional[List[str]] = None
    models_trained: List[str]
    evaluation_metrics: Dict[str, ModelMetricsOut]
    selected_model: Optional[str] = None
    model_version: Optional[str] = None
    deployed: bool
    previous_production_model: Optional[PreviousProductionModelOut] = None
    training_status: Literal["success", "failed"]
    errors: List[TrainingErrorOut] = []
