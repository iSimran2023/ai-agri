"""Model comparison framework: run every registered model (ARIMA, SARIMA,
XGBoost) against every crop/market series that has enough history, and save
the results in a structured, reusable form.

Adding a fourth model later requires zero changes here — it only has to be
registered in app/services/registry.py and this script picks it up.

Methodology (time-series validation, no shuffling):
  For each (crop, market) series, the last `--horizon` observations are held
  out as the test window and every earlier observation is training data.
  Models are fit only on the training window and scored on their forecast for
  the held-out dates — never the reverse. See evaluate_detailed() in
  app/evaluation/evaluator.py for the exact split and metric definitions.
  The best model per series is never hardcoded: it is picked from these
  holdout metrics by app.services.model_selection.select_best() (MAE first,
  RMSE then MAPE as tiebreakers) — the same rule production selection uses.

Outputs (in --out):
  comparison.json        structured result for the API: per series, every
                         model's metrics + actual-vs-predicted, and the best
                         model. Read it back with load_comparison().
  eval_results.json      flat metrics, one record per model x series
  comparison_table.csv   the same, as a report table
  predictions.csv        actual vs predicted, one row per model x series x day

Usage:
    python -m app.evaluation.compare datasets/prices.csv
    python -m app.evaluation.compare datasets/prices.csv --horizon 14 --out evaluation_results
"""

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

import pandas as pd

from app.preprocessing.pipeline import DATE, KEYS, TARGET, preprocess
from app.evaluation.evaluator import evaluate_detailed
from app.services.model_selection import select_best
from app.services.registry import MODEL_REGISTRY

COMPARISON_FILE = "comparison.json"

def min_obs(horizon: int) -> int:
    """Same sufficiency rule as app/training/trainer.py: enough history to
    both train and score a holdout of this length."""
    return 2 * horizon + 10


def load_series(df: pd.DataFrame, crop_id: int, market_id: int) -> pd.Series:
    g = df[(df.crop_id == crop_id) & (df.market_id == market_id)]
    freq = g["freq"].iloc[0] if "freq" in g else "D"
    return g.set_index(DATE)[TARGET].asfreq(freq)


def run(csv_path: str, horizon: int = 7) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Returns (comparison_table, predictions) — one row per model x series,
    and one row per model x series x forecast day, respectively."""
    df = preprocess(pd.read_csv(csv_path))

    results, predictions = [], []
    for (crop_id, market_id), g in df.groupby(KEYS, sort=True):
        series = load_series(df, crop_id, market_id)
        if series.isna().any() or len(series) < min_obs(horizon):
            print(f"skip crop={crop_id} market={market_id}: insufficient/gapped data ({len(series)} obs)")
            continue

        for model_name, model_cls in MODEL_REGISTRY.items():
            try:
                r = evaluate_detailed(model_cls, series, horizon, crop=crop_id, market=market_id)
            except Exception as e:
                print(f"skip model={model_name} crop={crop_id} market={market_id}: {e}")
                continue
            predictions.append(r.pop("predictions"))
            results.append(r)

    comparison = pd.DataFrame(results)
    preds = pd.concat(predictions, ignore_index=True) if predictions else pd.DataFrame(
        columns=["model", "crop", "market", "date", "actual", "predicted"]
    )
    return comparison, preds


def build_comparison(comparison: pd.DataFrame, preds: pd.DataFrame, horizon: int, dataset: str) -> Dict[str, Any]:
    """Group run()'s flat output by series into the JSON-ready shape the API
    serves. Each series' best model comes from select_best() over that series'
    candidates, so it changes whenever the metrics do."""
    series_out = []
    if not comparison.empty:
        for (crop, market), rows in comparison.groupby(["crop", "market"], sort=True):
            models = []
            for r in rows.to_dict("records"):
                # DataFrame turns a None MAPE into NaN; restore None so JSON stays
                # valid and select_best() treats it as "not appropriate".
                r["mape"] = None if pd.isna(r["mape"]) else r["mape"]
                r["training_period"] = [r["train_start"], r["train_end"]]  # key select_best() reports
                p = preds[(preds.model == r["model"]) & (preds.crop == crop) & (preds.market == market)]
                r["predictions"] = [
                    {"date": str(pd.Timestamp(d).date()), "actual": float(a), "predicted": float(v)}
                    for d, a, v in zip(p.date, p.actual, p.predicted)
                ]
                models.append(r)
            first = models[0]
            series_out.append(
                {
                    "crop": crop,
                    "market": market,
                    "train_period": [first["train_start"], first["train_end"]],
                    "test_period": [first["eval_start"], first["eval_end"]],
                    "best": select_best(models),
                    "models": sorted(models, key=lambda m: m["mae"]),
                }
            )
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "dataset": dataset,
        "horizon": horizon,
        "models_evaluated": sorted(MODEL_REGISTRY),
        "series": series_out,
    }


def load_comparison(out_dir: str = "evaluation_results") -> Optional[Dict[str, Any]]:
    """Read back the latest comparison.json, or None if compare hasn't run."""
    path = Path(out_dir) / COMPARISON_FILE
    return json.loads(path.read_text()) if path.exists() else None


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("csv")
    p.add_argument("--horizon", type=int, default=7, help="test-window length in observations")
    p.add_argument("--out", default="evaluation_results", help="output directory")
    a = p.parse_args(argv)

    comparison, preds = run(a.csv, a.horizon)

    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)

    report = build_comparison(comparison, preds, a.horizon, a.csv)
    # default=int: crop/market ids arrive as numpy ints from the groupby.
    (out / COMPARISON_FILE).write_text(json.dumps(report, indent=2, default=int))
    comparison.to_json(out / "eval_results.json", orient="records", indent=2)
    preds.to_csv(out / "predictions.csv", index=False)

    table_cols = ["model", "crop", "market", "mae", "rmse", "mape", "training_time_sec"]
    table = comparison[table_cols].rename(
        columns={
            "model": "Model", "crop": "Crop", "market": "Market", "mae": "MAE",
            "rmse": "RMSE", "mape": "MAPE", "training_time_sec": "Training Time",
        }
    )
    table.to_csv(out / "comparison_table.csv", index=False)

    print(table.to_string(index=False))
    for ser in report["series"]:
        b = ser["best"]
        print(f"best crop={ser['crop']} market={ser['market']}: {b['selectedModel']} (by {b['metric']}, MAE={b['mae']:.3f})")
    print(f"\nsaved -> {out}/{COMPARISON_FILE}, eval_results.json, comparison_table.csv, predictions.csv")


if __name__ == "__main__":
    sys.exit(main())
