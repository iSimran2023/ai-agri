"""Maps a model name string to its class. The one place that knows every
algorithm that exists — routes, training, and prediction all go through it
instead of hardcoding model-specific branches."""

from typing import Dict, Type

from app.models.arima_model import ArimaModel
from app.models.base_model import BaseForecastModel
from app.models.sarima_model import SarimaModel
from app.models.xgboost_model import XGBoostModel

MODEL_REGISTRY: Dict[str, Type[BaseForecastModel]] = {
    ArimaModel.name: ArimaModel,
    SarimaModel.name: SarimaModel,
    XGBoostModel.name: XGBoostModel,
}


def get_model_class(model_name: str) -> Type[BaseForecastModel]:
    try:
        return MODEL_REGISTRY[model_name]
    except KeyError:
        raise ValueError(f"unknown model_name={model_name!r}; choose one of {sorted(MODEL_REGISTRY)}")
