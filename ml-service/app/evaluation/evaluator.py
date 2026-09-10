"""Holdout evaluation — model-agnostic. Works for any BaseForecastModel subclass."""

from typing import Any, Dict, Type

import pandas as pd
from sklearn.metrics import mean_absolute_error, root_mean_squared_error

from app.models.base_model import BaseForecastModel


def evaluate(
    model_cls: Type[BaseForecastModel], series: pd.Series, horizon: int, **model_kwargs: Any
) -> Dict[str, float]:
    """Holdout the last `horizon` days: fit on history only, score the forecast.

    A backtest on data the model saw would report fiction, so the split comes
    before the fit. Multi-fold walk-forward is the upgrade when this number
    starts driving decisions.
    ponytail: single holdout fold, walk-forward CV if the metric gets load-bearing.
    """
    train, test = series[:-horizon], series[-horizon:]
    pred = model_cls(**model_kwargs).fit(train).forecast(len(test))["predicted_price"]
    return {
        "mae": float(mean_absolute_error(test, pred.values)),
        "rmse": float(root_mean_squared_error(test, pred.values)),
        "mape": float((abs(test.values - pred.values) / test.values).mean() * 100),
        "holdout_days": int(horizon),
    }
