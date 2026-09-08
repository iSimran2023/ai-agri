"""ARIMA price forecasting: load -> train -> evaluate -> forecast -> save.

Usage: python -m app.ml.training.arima cleaned.csv --crop 1 --market 1
One model per (crop, market) series — mandis do not share price dynamics.
"""

import argparse
import itertools
import warnings
from datetime import datetime, timezone
from pathlib import Path

import joblib
import pandas as pd
from sklearn.metrics import mean_absolute_error, root_mean_squared_error
from statsmodels.tsa.arima.model import ARIMA

from app.core.config import settings
from app.ml.preprocessing.pipeline import DATE, TARGET, preprocess

HORIZON = 7
GRID = list(itertools.product(range(3), range(3), range(3)))  # p,d,q in 0..2


def load_series(csv_path, crop_id, market_id, target=TARGET):
    """Reuse the cleaning pipeline, then pull one crop/market series.

    ARIMA needs a gap-free, evenly spaced index — that is exactly what
    preprocess() produces (daily asfreq + interpolation), so no second
    cleaning path exists here.
    """
    df = preprocess(pd.read_csv(csv_path))
    df = df[(df.crop_id == crop_id) & (df.market_id == market_id)]
    if df.empty:
        raise ValueError(f"no rows for crop_id={crop_id} market_id={market_id}")
    s = df.set_index(DATE)[target].asfreq("D")
    return s.interpolate("time")  # asfreq can reopen gaps dropped as too-long


def pick_order(series):
    """Grid-search (p,d,q) by AIC. Hardcoding (1,1,1) is cheaper to write and
    usually worse; 27 fits on a few thousand points costs seconds."""
    best = (float("inf"), (1, 1, 1))
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")  # statsmodels is loud about non-convergence
        for order in GRID:
            try:
                aic = ARIMA(series, order=order).fit().aic
            except Exception:
                continue  # non-stationary/non-invertible combos just lose
            if aic < best[0]:
                best = (aic, order)
    return best[1]


def evaluate(series, order, horizon=HORIZON):
    """Holdout the last `horizon` days: fit on history only, score the forecast.

    A backtest on data the model saw would report fiction, so the split comes
    before the fit. Multi-fold walk-forward is the upgrade when this number
    starts driving decisions.
    ponytail: single holdout fold, walk-forward CV if the metric gets load-bearing.
    """
    train, test = series[:-horizon], series[-horizon:]
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        pred = ARIMA(train, order=order).fit().forecast(len(test))
    return {
        "mae": float(mean_absolute_error(test, pred)),
        "rmse": float(root_mean_squared_error(test, pred)),
        "mape": float((abs(test - pred.values) / test).mean() * 100),
        "holdout_days": int(horizon),
    }


def forecast(series, order, horizon=HORIZON):
    """Refit on the FULL series (holdout was only for scoring), then predict."""
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        fit = ARIMA(series, order=order).fit()
    f = fit.get_forecast(horizon)
    out = f.conf_int()
    out.columns = ["lower", "upper"]
    out.insert(0, "predicted_price", f.predicted_mean)
    return fit, out.rename_axis(DATE)


def run(csv_path, crop_id, market_id, horizon=HORIZON, order=None, store=None):
    series = load_series(csv_path, crop_id, market_id)
    if len(series) < 2 * horizon + 10:
        raise ValueError(f"series too short to train and score: {len(series)} days")

    order = order or pick_order(series)
    metrics = evaluate(series, order, horizon)
    fit, preds = forecast(series, order, horizon)

    store = Path(store or settings.model_store_path)
    store.mkdir(parents=True, exist_ok=True)
    path = store / f"arima_crop{crop_id}_market{market_id}.joblib"
    joblib.dump(
        {
            "model": fit,           # statsmodels results: has .forecast() at load time
            "order": order,
            "metrics": metrics,
            "crop_id": crop_id,
            "market_id": market_id,
            "trained_on": [str(series.index.min().date()), str(series.index.max().date())],
            "n_obs": len(series),
            "last_price": float(series.iloc[-1]),  # inference reports this as "current"
            "last_date": str(series.index[-1].date()),
            "recent_mean": float(series.iloc[-HORIZON:].mean()),  # trend baseline, noise-robust
            # Daily volatility over the trailing month: the yardstick advisory
            # uses to tell a real move apart from ordinary mandi noise.
            "volatility_pct": float(series.pct_change().tail(30).std() * 100),
            "trained_at": datetime.now(timezone.utc).isoformat(),
        },
        path,
    )
    return {"order": order, "metrics": metrics, "forecast": preds, "model_path": str(path)}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("csv")
    p.add_argument("--crop", type=int, required=True)
    p.add_argument("--market", type=int, required=True)
    p.add_argument("--horizon", type=int, default=HORIZON)
    p.add_argument("--order", help="skip the AIC search, e.g. 1,1,1")
    a = p.parse_args(argv)

    order = tuple(int(x) for x in a.order.split(",")) if a.order else None
    r = run(a.csv, a.crop, a.market, a.horizon, order)
    m = r["metrics"]
    print(f"order={r['order']}  MAE={m['mae']:.2f}  RMSE={m['rmse']:.2f}  MAPE={m['mape']:.1f}%")
    print(r["forecast"].round(2).to_string())
    print(f"saved -> {r['model_path']}")


if __name__ == "__main__":
    main()
