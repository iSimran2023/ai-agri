"""Pick which trained algorithm (ARIMA/SARIMA/XGBoost) a crop/market's
predictions come from, based on actual evaluation results — never hardcoded.

Selection process (all candidates were evaluated on the same holdout window,
see app.training.trainer / app.evaluation.evaluator.evaluate_detailed):
  1. Primary metric: MAE. Lowest wins outright, unless others are "very close".
  2. "Very close" = within CLOSE_REL of the best MAE. Among those, RMSE
     breaks the tie (RMSE weights large misses more, useful when MAE alone
     can't separate two models that are close on average error).
  3. If RMSE still can't separate them, MAPE is the last tiebreaker — but
     only among candidates where MAPE is defined (evaluate_detailed() omits
     it when a test-period price was 0, where percentage error is undefined).
  4. If every metric ties exactly, fall back to the lowest MAE deterministically
     (no randomness) so repeated runs on identical inputs agree.

ponytail: CLOSE_REL is a fixed 3% band, not a significance test. A real
upgrade (Diebold-Mariano or similar) is the move if model swaps start getting
second-guessed; for a handful of crop/market series this is enough signal.

Usage: python -m app.services.model_selection --crop 1 --market 1
"""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib

from app.core.config import settings

CLOSE_REL = 0.03  # "very close" = within 3% of the best value


def _closest_group(evaluations: List[Dict[str, Any]], key: str) -> List[Dict[str, Any]]:
    ranked = sorted(evaluations, key=lambda e: e[key])
    best = ranked[0][key]
    return [e for e in ranked if e[key] <= best * (1 + CLOSE_REL)]


def select_best(evaluations: List[Dict[str, Any]]) -> Dict[str, Any]:
    """evaluations: one dict per candidate model, each with at minimum
    model, mae, rmse, and optionally mape (None when not appropriate for
    that price data), eval_start, eval_end, trained_at.

    Returns the schema the BCA report / production service consumes:
    selectedModel, metric, mae, rmse, mape, evaluationPeriod, trainedAt.
    """
    if not evaluations:
        raise ValueError("no evaluations to select from")

    by_mae = _closest_group(evaluations, "mae")
    metric_used = "MAE"
    pool = by_mae

    if len(by_mae) > 1:
        by_rmse = _closest_group(by_mae, "rmse")
        metric_used = "MAE+RMSE"
        pool = by_rmse

        if len(by_rmse) > 1:
            # All candidates share the same test-period actuals, so MAPE is only
            # "appropriate" here when it's defined for every remaining candidate —
            # one missing value (a zero price in the test window) makes the
            # percentage metric meaningless for this evaluation period, not just
            # for that one model.
            if all(e.get("mape") is not None for e in by_rmse):
                by_mape = _closest_group(by_rmse, "mape")
                if len(by_mape) == 1:
                    metric_used = "MAE+RMSE+MAPE"
                    pool = by_mape

    winner = sorted(pool, key=lambda e: e["mae"])[0]  # deterministic final tie-break

    eval_start, eval_end = winner.get("eval_start"), winner.get("eval_end")
    return {
        "selectedModel": winner["model"],
        "metric": metric_used,
        "mae": winner["mae"],
        "rmse": winner["rmse"],
        "mape": winner.get("mape"),
        "evaluationPeriod": f"{eval_start} to {eval_end}" if eval_start else None,
        "trainingPeriod": winner.get("training_period"),
        "trainedAt": winner.get("trained_at"),
    }


def _load_evaluations(crop_id: int, market_id: int, store: Path) -> List[Dict[str, Any]]:
    """Every trained algorithm's evaluation dict for one crop/market in one
    model store directory — the shape select_best() consumes. Shared by
    select_for() (production store) and the retraining pipeline (staging store)."""
    matches = sorted(store.glob(f"*_crop{crop_id}_market{market_id}.joblib"))
    evaluations = []
    for path in matches:
        art = joblib.load(path)
        evaluation = art.get("evaluation", {})
        evaluations.append(
            {
                "model": art.get("model_name", path.stem.split("_crop")[0]),
                "mae": art["metrics"]["mae"],
                "rmse": art["metrics"]["rmse"],
                "mape": art["metrics"].get("mape"),
                "eval_start": evaluation.get("eval_start"),
                "eval_end": evaluation.get("eval_end"),
                "training_period": art.get("trained_on"),
                "trained_at": art.get("trained_at"),
            }
        )
    return evaluations


def select_for(crop_id: int, market_id: int, store: Optional[str] = None) -> Dict[str, Any]:
    """Load every trained algorithm for this crop/market from disk, select the
    best one from their actual holdout metrics, and persist the decision so
    the prediction service can use it without recomputing anything."""
    store = Path(store or settings.model_store_path)
    evaluations = _load_evaluations(crop_id, market_id, store)
    if not evaluations:
        raise ValueError(f"no trained models for crop_id={crop_id} market_id={market_id}")

    result = select_best(evaluations)
    result["cropId"] = crop_id
    result["marketId"] = market_id
    result["candidates"] = evaluations  # full audit trail: every model's metrics, not just the winner

    out_path = store / f"selected_crop{crop_id}_market{market_id}.json"
    out_path.write_text(json.dumps(result, indent=2))
    result["_path"] = str(out_path)
    return result


def load_selection(crop_id: int, market_id: int, store: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """Read back a previously stored selection, or None if none has been made yet."""
    store = Path(store or settings.model_store_path)
    path = store / f"selected_crop{crop_id}_market{market_id}.json"
    return json.loads(path.read_text()) if path.exists() else None


def list_trained_models(store: Optional[str] = None) -> List[Dict[str, Any]]:
    """Every trained model artifact's evaluation record, for the admin view.
    Deliberately returns only crop/market/model identifiers and metrics — no
    file paths, since this is exposed over an admin API endpoint."""
    store = Path(store or settings.model_store_path)
    out = []
    for path in sorted(store.glob("*_crop*_market*.joblib")):
        art = joblib.load(path)
        evaluation = art.get("evaluation", {})
        eval_start, eval_end = evaluation.get("eval_start"), evaluation.get("eval_end")
        out.append(
            {
                "model_name": art.get("model_name", path.stem.split("_crop")[0]),
                "crop_id": art.get("crop_id"),
                "market_id": art.get("market_id"),
                "n_obs": art.get("n_obs"),
                "mae": art["metrics"]["mae"],
                "rmse": art["metrics"]["rmse"],
                "mape": art["metrics"].get("mape"),
                "evaluation_period": f"{eval_start} to {eval_end}" if eval_start else None,
                "training_period": art.get("trained_on"),
                "trained_at": art.get("trained_at"),
                "evaluation_points": art.get("evaluation_points", []),
            }
        )
    return out


def list_selections(store: Optional[str] = None) -> List[Dict[str, Any]]:
    """Every currently-selected production model, for the admin view."""
    store = Path(store or settings.model_store_path)
    out = []
    for path in sorted(store.glob("selected_crop*_market*.json")):
        s = json.loads(path.read_text())
        out.append(
            {
                "crop_id": s["cropId"],
                "market_id": s["marketId"],
                "selected_model": s["selectedModel"],
                "metric": s["metric"],
                "mae": s["mae"],
                "rmse": s["rmse"],
                "mape": s.get("mape"),
                "evaluation_period": s.get("evaluationPeriod"),
                "training_period": s.get("trainingPeriod"),
                "trained_at": s.get("trainedAt"),
            }
        )
    return out


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--crop", type=int, required=True)
    p.add_argument("--market", type=int, required=True)
    a = p.parse_args(argv)

    result = select_for(a.crop, a.market)
    print(json.dumps({k: v for k, v in result.items() if k != "candidates"}, indent=2))
    print(f"saved -> {result['_path']}")


if __name__ == "__main__":
    sys.exit(main())
