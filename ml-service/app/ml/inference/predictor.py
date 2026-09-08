"""Load a saved ARIMA artifact and answer one prediction request."""

from functools import lru_cache
from pathlib import Path

import joblib

from app.core.config import settings

HORIZON = 7
FLAT_PCT = 1.0  # moves under this are noise, not a trend


class ModelNotFound(Exception):
    pass


def find_model(crop_id, market_id=None, store=None):
    """Resolve crop (+ optional market) to one artifact path.

    Models are trained per crop/market, so a crop with several trained mandis
    is ambiguous — that is the caller's choice to make, not ours to guess.
    """
    store = Path(store or settings.model_store_path)
    matches = sorted(store.glob(f"arima_crop{crop_id}_market{market_id or '*'}.joblib"))
    if not matches:
        raise ModelNotFound(f"no trained model for crop_id={crop_id}")
    if len(matches) > 1:
        markets = [p.stem.split("_market")[1] for p in matches]
        raise ModelNotFound(f"crop_id={crop_id} has models for markets {markets}; specify market_id")
    return matches[0]


@lru_cache(maxsize=32)
def _load(path, mtime):
    return joblib.load(path)  # mtime is in the key so a retrain invalidates the cache


def load_model(path):
    path = Path(path)
    return _load(str(path), path.stat().st_mtime)


def predict(crop_id, market_id=None, horizon=HORIZON, store=None):
    path = find_model(crop_id, market_id, store)
    art = load_model(path)

    if "volatility_pct" not in art:  # trained before volatility shipped
        raise ModelNotFound(f"model for crop_id={crop_id} is stale, retrain it")

    f = art["model"].get_forecast(horizon)
    predicted = float(f.predicted_mean.iloc[-1])
    lower, upper = (float(x) for x in f.conf_int().iloc[-1])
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
        "current_price": round(current, 2),
        "predicted_price": round(predicted, 2),
        "trend": "stable" if abs(change_pct) < FLAT_PCT else ("up" if change_pct > 0 else "down"),
        "change_pct": round(change_pct, 2),  # vs the trailing 7-day average
        "confidence": round(confidence, 4),
        "volatility_pct": round(art["volatility_pct"], 2),
        "forecast_date": str(f.predicted_mean.index[-1].date()),
        "as_of": art["last_date"],
        "holdout_mae": art["metrics"]["mae"],
        "model_version": art["trained_at"],
    }
