"""Train any registered model on one crop/market series: load -> fit -> evaluate -> save.

Usage: python -m app.training.trainer datasets/prices.csv --crop 1 --market 1 --model arima
"""

import argparse
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional, Tuple

import joblib
import pandas as pd

from app.core.config import settings
from app.evaluation.evaluator import evaluate_detailed
from app.preprocessing.pipeline import DATE, TARGET, preprocess
from app.services.registry import get_model_class

HORIZON = 7
# Training bridges gaps up to a month (Kalimati's market-wide closures: 16 days
# in Aug 2023, 28 in Sep 2025) so series reach back to 2023 instead of only
# the stretch after the latest closure. Longer holes (off-season fruit) stay
# holes. The 7-day holdout is always real prices, so metrics remain honest.
TRAIN_MAX_GAP = 31


def load_series(csv_path: str, crop_id: int, market_id: int, target: str = TARGET) -> pd.Series:
    """Reuse the cleaning pipeline, then pull one crop/market series.

    preprocess() already fills gaps up to its interpolation limit and drops
    calendar dates it could not fill honestly (never fabricates across a long
    hole). If such a hole remains for this crop/market, train only on the
    most recent unbroken stretch after it rather than interpolating across
    it — a forecast through fabricated history is worse than less history.
    Callers' minimum-length checks reject a stretch too short to use.
    """
    df = preprocess(pd.read_csv(csv_path), max_gap=TRAIN_MAX_GAP)
    df = df[(df.crop_id == crop_id) & (df.market_id == market_id)]
    if df.empty:
        raise ValueError(f"no rows for crop_id={crop_id} market_id={market_id}")
    freq = df["freq"].iloc[0] if "freq" in df else "D"
    s = df.set_index(DATE)[target].asfreq(freq)
    if s.isna().any():
        s = s[s.index > s[s.isna()].index.max()]
    return s


def train(
    model_name: str,
    csv_path: str,
    crop_id: int,
    market_id: int,
    horizon: int = HORIZON,
    order: Optional[Tuple[int, int, int]] = None,
    store: Optional[str] = None,
) -> dict:
    series = load_series(csv_path, crop_id, market_id)
    if len(series) < 2 * horizon + 10:
        raise ValueError(f"series too short to train and score: {len(series)} days")

    model_cls = get_model_class(model_name)
    kwargs = {"order": order} if order else {}

    # Fit once on the full series — this both resolves any auto-picked
    # hyperparameters (e.g. ARIMA/SARIMA order) and produces the production model.
    model = model_cls(**kwargs).fit(series)
    resolved_kwargs = {}
    if hasattr(model, "order"):
        resolved_kwargs["order"] = model.order
    if hasattr(model, "seasonal_order"):
        resolved_kwargs["seasonal_order"] = model.seasonal_order

    # Pass only the caller's kwargs, NOT resolved_kwargs: those were searched on
    # the full series (test window included), so reusing them would leak the
    # holdout into hyperparameter selection. evaluate_detailed() re-runs the
    # search on the training slice alone — slower, but the metric is honest.
    # eval_detail carries eval_start/eval_end (the test-period dates) and timing —
    # both feed app.services.model_selection, which picks a model across algorithms
    # using metrics from this same holdout window.
    eval_detail = evaluate_detailed(model_cls, series, horizon, crop=crop_id, market=market_id, **kwargs)
    # Keep the real per-day holdout points (not just the aggregate MAE/RMSE) —
    # the admin/research dashboard's actual-vs-predicted and forecast-vs-actual
    # charts read these back verbatim rather than being handed anything synthetic.
    evaluation_points = [
        {"date": str(row.date.date()), "actual": round(float(row.actual), 2), "predicted": round(float(row.predicted), 2)}
        for row in eval_detail.pop("predictions").itertuples()
    ]
    metrics = {
        "mae": eval_detail["mae"],
        "rmse": eval_detail["rmse"],
        "mape": eval_detail["mape"],
        "holdout_days": horizon,
    }
    preds = model.forecast(horizon)

    store = Path(store or settings.model_store_path)
    store.mkdir(parents=True, exist_ok=True)
    path = store / f"{model_name}_crop{crop_id}_market{market_id}.joblib"
    joblib.dump(
        {
            "model_name": model_name,
            "model": model,             # implements BaseForecastModel.forecast()
            "params": resolved_kwargs,
            "selection": getattr(model, "selection_", {}),  # how those params were chosen
            "feature_version": getattr(model, "feature_version_", None),  # None for models with no engineered-feature pipeline (ARIMA/SARIMA)
            "metrics": metrics,
            "evaluation": eval_detail,  # full holdout detail: eval_start/eval_end, timing, model_params
            "evaluation_points": evaluation_points,  # real per-day {date, actual, predicted} for charting
            "crop_id": crop_id,
            "market_id": market_id,
            "trained_on": [str(series.index.min().date()), str(series.index.max().date())],
            "n_obs": len(series),
            "last_price": float(series.iloc[-1]),  # inference reports this as "current"
            "last_date": str(series.index[-1].date()),
            "recent_mean": float(series.iloc[-horizon:].mean()),  # trend baseline, noise-robust
            # Daily volatility over the trailing month: the yardstick advisory
            # uses to tell a real move apart from ordinary mandi noise.
            "volatility_pct": float(series.pct_change().tail(30).std() * 100),
            "trained_at": datetime.now(timezone.utc).isoformat(),
        },
        path,
    )
    return {
        "model_name": model_name,
        "params": resolved_kwargs,
        "selection": getattr(model, "selection_", {}),
        "feature_version": getattr(model, "feature_version_", None),
        "metrics": metrics,
        "forecast": preds,
        "model_path": str(path),
    }


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("csv")
    p.add_argument("--crop", type=int, required=True)
    p.add_argument("--market", type=int, required=True)
    p.add_argument("--model", default="arima", choices=["arima", "sarima", "xgboost"])
    p.add_argument("--horizon", type=int, default=HORIZON)
    p.add_argument("--order", help="ARIMA only — skip the AIC search, e.g. 1,1,1. SARIMA has no (p,d,q)-only "
                                    "override yet: it always auto-selects order + seasonal_order together.")
    a = p.parse_args(argv)

    order = tuple(int(x) for x in a.order.split(",")) if a.order else None
    r = train(a.model, a.csv, a.crop, a.market, a.horizon, order)
    m = r["metrics"]
    print(f"model={r['model_name']} params={r['params']} selection={r['selection']}")
    print(f"MAE={m['mae']:.2f}  RMSE={m['rmse']:.2f}  MAPE={m['mape']:.1f}%")
    print(r["forecast"].round(2).to_string())
    print(f"saved -> {r['model_path']}")


if __name__ == "__main__":
    main()
