"""Holdout evaluation — model-agnostic. Works for any BaseForecastModel subclass."""

import time
from typing import Any, Dict, Optional, Type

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


def evaluate_detailed(
    model_cls: Type[BaseForecastModel],
    series: pd.Series,
    horizon: int,
    crop: Optional[str] = None,
    market: Optional[str] = None,
    **model_kwargs: Any,
) -> Dict[str, Any]:
    """Same chronological holdout as evaluate(), plus everything the BCA report
    needs to compare models on a like-for-like basis: wall-clock train/predict
    time, resolved hyperparameters, series size, and the predicted-vs-actual
    rows themselves (for plotting).

    Methodology (record this in the report):
    - The series is never shuffled. It is split at a single point in time:
      everything up to `horizon` days before the end is training data, the
      final `horizon` days are the test window. The model only ever sees
      training data before producing its forecast, so test-window metrics
      reflect genuine out-of-sample performance, not memorization.
    - MAE and RMSE are in the same units as price (NPR/kg) and are always
      reported. MAPE is reported too, but only "where appropriate": it is
      undefined when a test-window price is exactly 0, so those rows are
      excluded from the MAPE average (and MAPE is None if every row is 0).
    - training time / prediction time are wall-clock seconds for this single
      fit/forecast call, measured with the same timer for every model so the
      numbers are comparable across ARIMA, SARIMA, and XGBoost.
    """
    train, test = series[:-horizon], series[-horizon:]

    model = model_cls(**model_kwargs)
    t0 = time.perf_counter()
    model.fit(train)
    train_seconds = time.perf_counter() - t0

    t0 = time.perf_counter()
    forecast = model.forecast(len(test))
    predict_seconds = time.perf_counter() - t0

    pred = forecast["predicted_price"]
    actual = test.values
    predicted = pred.values

    abs_err = abs(actual - predicted)
    nonzero = actual != 0
    mape = float((abs_err[nonzero] / actual[nonzero]).mean() * 100) if nonzero.any() else None

    params = {"order": getattr(model, "order", None), "seasonal_order": getattr(model, "seasonal_order", None)}
    params = {k: v for k, v in {**params, **model_kwargs}.items() if v is not None}

    predictions = pd.DataFrame({"date": test.index, "actual": actual, "predicted": predicted})
    predictions.insert(0, "market", market)
    predictions.insert(0, "crop", crop)
    predictions.insert(0, "model", model_cls.name)

    return {
        "model": model_cls.name,
        "crop": crop,
        "market": market,
        "n_obs": int(len(series)),
        "forecast_horizon": int(horizon),
        "train_start": str(train.index.min().date()),
        "train_end": str(train.index.max().date()),
        "eval_start": str(test.index.min().date()),
        "eval_end": str(test.index.max().date()),
        "mae": float(mean_absolute_error(actual, predicted)),
        "rmse": float(root_mean_squared_error(actual, predicted)),
        "mape": mape,
        "training_time_sec": round(train_seconds, 4),
        "prediction_time_sec": round(predict_seconds, 4),
        "model_params": params,
        "predictions": predictions,
    }
