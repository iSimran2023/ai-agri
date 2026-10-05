"""Load a saved model artifact and answer one prediction request.

Supports two artifact shapes so pre-refactor ARIMA models keep working
without retraining:
- legacy (pre-refactor ARIMA only): "model" is a raw statsmodels results object.
- current: "model_name" + "model" is a BaseForecastModel instance with .forecast().
"""

from datetime import date
from functools import lru_cache
from pathlib import Path

import joblib

from app.core.config import settings
from app.services.model_selection import load_selection

HORIZON = 7
FLAT_PCT = 1.0  # moves under this are noise, not a trend


class ModelNotFound(Exception):
    pass


def list_models(store=None):
    """Every (crop_id, market_id) pair with a saved artifact of any algorithm,
    read off the filenames (the same convention find_model globs on)."""
    store = Path(store or settings.model_store_path)
    pairs = set()
    for path in store.glob("*_crop*_market*.joblib"):
        crop, market = path.stem.split("_crop")[-1].split("_market")
        pairs.add((int(crop), int(market)))
    return [{"crop_id": c, "market_id": m} for c, m in sorted(pairs)]


def find_model(crop_id, market_id=None, model_name=None, store=None):
    """Resolve crop (+ optional market, + optional algorithm) to one artifact path.

    Models are trained per crop/market, so a crop with several trained mandis
    is ambiguous — that is the caller's choice to make, not ours to guess.

    When several algorithms are trained for the same crop/market and the
    caller didn't name one explicitly (model_name=None), production defers to
    the stored model-selection decision (app.services.model_selection) rather
    than guessing — that decision was itself made from actual holdout metrics,
    not hardcoded. Passing model_name still overrides it, for experimentation
    or admin use.
    """
    store = Path(store or settings.model_store_path)
    matches = sorted(store.glob(f"{model_name or '*'}_crop{crop_id}_market{market_id or '*'}.joblib"))
    if not matches:
        raise ModelNotFound(f"no trained model for crop_id={crop_id}")
    if len(matches) > 1:
        markets = {p.stem.split("_market")[1] for p in matches}
        if market_id is None and len(markets) == 1:  # one market trained, so it isn't ambiguous
            market_id = int(markets.pop())
        if model_name is None and market_id is not None:
            selection = load_selection(crop_id, market_id, store)
            if selection:
                matches = sorted(store.glob(f"{selection['selectedModel']}_crop{crop_id}_market{market_id}.joblib"))
        if len(matches) != 1:
            options = [p.stem for p in matches]
            raise ModelNotFound(
                f"crop_id={crop_id} matches multiple trained models {options}; specify market_id and/or "
                "model_name, or run app.services.model_selection to pick one for production"
            )
    return matches[0]


@lru_cache(maxsize=32)
def _load(path, mtime):
    return joblib.load(path)  # mtime is in the key so a retrain invalidates the cache


def load_model(path):
    path = Path(path)
    return _load(str(path), path.stat().st_mtime)


def predict(crop_id, market_id=None, horizon=HORIZON, model_name=None, store=None):
    path = find_model(crop_id, market_id, model_name, store)
    art = load_model(path)

    if "volatility_pct" not in art:  # trained before volatility shipped
        raise ModelNotFound(f"model for crop_id={crop_id} is stale, retrain it")

    # Data ends at art["last_date"], but "7 days ahead" means from today, not
    # from the last observation — forecast through the gap and keep only the
    # requested window, so the series always starts tomorrow.
    gap = max(0, (date.today() - date.fromisoformat(art["last_date"])).days)
    steps = horizon + gap

    if "model_name" in art:  # current artifact format — model implements BaseForecastModel
        f = art["model"].forecast(steps).iloc[-horizon:]
        predicted = float(f["predicted_price"].iloc[-1])
        lower, upper = float(f["lower"].iloc[-1]), float(f["upper"].iloc[-1])
        forecast_date = str(f.index[-1].date())
        forecast_series = [
            {"date": str(d.date()), "predicted_price": round(float(p), 2), "lower": round(float(lo), 2), "upper": round(float(hi), 2)}
            for d, p, lo, hi in zip(f.index, f["predicted_price"], f["lower"], f["upper"])
        ]
    else:  # legacy pre-refactor ARIMA artifact — raw statsmodels results object
        f = art["model"].get_forecast(steps)
        mean, ci = f.predicted_mean.iloc[-horizon:], f.conf_int().iloc[-horizon:]
        predicted = float(mean.iloc[-1])
        lower, upper = (float(x) for x in ci.iloc[-1])
        forecast_date = str(mean.index[-1].date())
        forecast_series = [
            {"date": str(d.date()), "predicted_price": round(float(p), 2), "lower": round(float(lo), 2), "upper": round(float(hi), 2)}
            for d, p, (lo, hi) in zip(mean.index, mean, ci.values)
        ]
    current = art["last_price"]

    # Trend is measured against the last week's average, not the last tick:
    # one noisy observation should not flip a crop from "down" to "up".
    baseline = art["recent_mean"]
    change_pct = (predicted - baseline) / baseline * 100
    # Confidence from the forecast interval: a band half as wide as the price
    # itself is worthless, a tight band is trustworthy. Holdout MAE ships too,
    # so a caller can second-guess this number with the real error.
    confidence = max(0.0, min(1.0, 1 - (upper - lower) / 2 / max(abs(predicted), 1e-9)))

    return {
        "crop_id": crop_id,
        "market_id": int(path.stem.split("_market")[1]),
        "horizon": horizon,
        "current_price": round(current, 2),
        "predicted_price": round(predicted, 2),
        "trend": "stable" if abs(change_pct) < FLAT_PCT else ("up" if change_pct > 0 else "down"),
        "change_pct": round(change_pct, 2),  # vs the trailing 7-day average
        "confidence": round(confidence, 4),
        "volatility_pct": round(art["volatility_pct"], 2),
        "forecast_date": forecast_date,
        "as_of": art["last_date"],
        "holdout_mae": art["metrics"]["mae"],
        "model_version": art["trained_at"],
        "model_name": art.get("model_name", "arima"),  # legacy artifacts predate this field but are all ARIMA
        "feature_version": art.get("feature_version"),
        "training_period": art.get("trained_on"),
        "forecast": forecast_series,
    }
