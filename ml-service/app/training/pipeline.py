"""Controlled retraining workflow: dataset -> validate -> preprocess -> train
every registered model -> evaluate -> compare -> select the best -> promote
to production only if it actually beats what is already serving.

    New models trained
          |
      Evaluation
          |
    Compare with current production model
          |
        Better?
     YES /    \\ NO
   Deploy      Keep current model

Nothing here runs on a schedule — this module is meant to be invoked by hand
(CLI below, or the admin "Train Models" operation), not by a cron/worker.
Wiring it to a scheduler is future work; this project's infrastructure has
no job runner to hang one off of.

Every candidate model is trained into a per-run staging directory first, so
a retrain can never partially overwrite the production artifacts before the
comparison against the incumbent has actually happened. Promotion copies the
whole staged batch into the production store only when the new batch's best
model beats the current production model's own score (via the same
select_best() rules used everywhere else in this codebase) — never on ties,
never automatically just because retraining ran.
"""

import argparse
import json
import logging
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.core.config import settings
from app.services.model_selection import _load_evaluations, load_selection, select_best
from app.services.registry import MODEL_REGISTRY
from app.training.trainer import HORIZON, load_series, train

logger = logging.getLogger(__name__)


def _run_id(crop_id: int, market_id: int) -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f")
    return f"crop{crop_id}_market{market_id}_{stamp}"


def _incumbent_evaluation(incumbent: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    """Reshape a stored selection.json into the dict shape select_best()
    consumes, so the incumbent competes in the exact same comparison as the
    freshly-trained candidates — one set of rules, not a second bespoke check."""
    if not incumbent:
        return None
    return {
        "model": incumbent["selectedModel"],
        "mae": incumbent["mae"],
        "rmse": incumbent["rmse"],
        "mape": incumbent.get("mape"),
        "training_period": incumbent.get("trainingPeriod"),
        "trained_at": incumbent.get("trainedAt"),
    }


def run_training(
    crop_id: int,
    market_id: int,
    csv_path: Optional[str] = None,
    horizon: int = HORIZON,
    model_names: Optional[List[str]] = None,
    store: Optional[str] = None,
) -> Dict[str, Any]:
    """Run the full controlled retraining workflow for one crop/market and
    return the training result record (also persisted to
    <store>/training_runs/<run_id>.json)."""
    csv_path = csv_path or settings.dataset_path  # step 1: dataset update — defaults to the standing dataset file
    model_names = model_names or list(MODEL_REGISTRY)
    production_store = Path(store or settings.model_store_path)
    run_id = _run_id(crop_id, market_id)
    staging_store = production_store / "staging" / run_id

    record: Dict[str, Any] = {
        "run_id": run_id,
        "training_date": datetime.now(timezone.utc).isoformat(),
        "crop_id": crop_id,
        "market_id": market_id,
        "dataset_period": None,
        "models_trained": [],
        "evaluation_metrics": {},
        "selected_model": None,
        "model_version": None,
        "deployed": False,
        "previous_production_model": None,
        "training_status": "failed",
        "errors": [],
    }

    logger.info("training run %s: starting for crop_id=%s market_id=%s", run_id, crop_id, market_id)

    # steps 2-3: data validation + preprocessing (preprocess() runs inside
    # load_series; a bad/gappy dataset fails loudly here, before anything trains)
    try:
        series = load_series(csv_path, crop_id, market_id)
        record["dataset_period"] = [str(series.index.min().date()), str(series.index.max().date())]
        logger.info("training run %s: dataset validated, %d observations (%s to %s)", run_id, len(series), *record["dataset_period"])
    except Exception as e:
        logger.error("training run %s: dataset validation failed: %s", run_id, e)
        record["errors"].append({"stage": "validation", "message": str(e)})
        _persist(record, production_store)
        return record

    # steps 4-7: train + evaluate every registered model. One model's
    # failure (e.g. SARIMA non-convergence) does not abort the others —
    # it is recorded and simply excluded from the comparison pool.
    for model_name in model_names:
        try:
            result = train(model_name, csv_path, crop_id, market_id, horizon, store=str(staging_store))
            record["models_trained"].append(model_name)
            record["evaluation_metrics"][model_name] = result["metrics"]
            logger.info("training run %s: trained %s — MAE=%.3f RMSE=%.3f", run_id, model_name, result["metrics"]["mae"], result["metrics"]["rmse"])
        except Exception as e:
            logger.error("training run %s: training %s failed: %s", run_id, model_name, e)
            record["errors"].append({"stage": model_name, "message": str(e)})

    if not record["models_trained"]:
        record["training_status"] = "failed"
        logger.error("training run %s: every model failed to train — nothing to evaluate", run_id)
        _persist(record, production_store)
        return record

    # step 8-9: compare metrics, select the best of the newly-trained candidates
    candidates = _load_evaluations(crop_id, market_id, staging_store)
    incumbent_selection = load_selection(crop_id, market_id, str(production_store))
    incumbent_eval = _incumbent_evaluation(incumbent_selection)
    record["previous_production_model"] = (
        {"model": incumbent_eval["model"], "mae": incumbent_eval["mae"], "rmse": incumbent_eval["rmse"], "mape": incumbent_eval["mape"]}
        if incumbent_eval
        else None
    )

    # Incumbent listed first: select_best()'s final tie-break is a stable
    # sort by MAE, so an exact tie resolves in the incumbent's favor — a
    # retrain must be strictly better to replace production, never just
    # as-good.
    pool = ([incumbent_eval] if incumbent_eval else []) + candidates
    decision = select_best(pool)
    record["selected_model"] = decision["selectedModel"]
    record["model_version"] = decision["trainedAt"]

    # step 12: promote only if a freshly-trained candidate actually won —
    # never when the incumbent (identified by its own trained_at, since a
    # retrained model can share the incumbent's algorithm name) is the winner.
    incumbent_kept = incumbent_eval is not None and decision["trainedAt"] == incumbent_eval["trained_at"]
    if incumbent_kept:
        record["training_status"] = "success"
        record["deployed"] = False
        logger.info(
            "training run %s: retrained models did not beat production (%s, MAE=%.3f) — keeping current model",
            run_id, incumbent_eval["model"], incumbent_eval["mae"],
        )
    else:
        # step 10-11 (promotion): copy every successfully-trained artifact from
        # staging into production. The selection.json is written directly from
        # `decision` (the comparison already made above) rather than by asking
        # select_for() to recompute from disk — an untouched, unrelated old
        # artifact left over from a prior run must not silently change what
        # this run decided to deploy.
        production_store.mkdir(parents=True, exist_ok=True)
        for model_name in record["models_trained"]:
            src = staging_store / f"{model_name}_crop{crop_id}_market{market_id}.joblib"
            shutil.copy2(src, production_store / src.name)
        selection_path = production_store / f"selected_crop{crop_id}_market{market_id}.json"
        selection_path.write_text(json.dumps({**decision, "cropId": crop_id, "marketId": market_id, "candidates": pool}, indent=2))
        record["training_status"] = "success"
        record["deployed"] = True
        logger.info("training run %s: deployed %s as the new production model (MAE=%.3f)", run_id, decision["selectedModel"], decision["mae"])

    _persist(record, production_store)
    return record


def _persist(record: Dict[str, Any], store: Path) -> None:
    runs_dir = store / "training_runs"
    runs_dir.mkdir(parents=True, exist_ok=True)
    (runs_dir / f"{record['run_id']}.json").write_text(json.dumps(record, indent=2))


def list_training_runs(crop_id: Optional[int] = None, market_id: Optional[int] = None, store: Optional[str] = None) -> List[Dict[str, Any]]:
    """Past training result records, newest first — the audit trail behind
    every 'model version' and every deploy/keep decision."""
    runs_dir = Path(store or settings.model_store_path) / "training_runs"
    if not runs_dir.exists():
        return []
    runs = [json.loads(p.read_text()) for p in runs_dir.glob("*.json")]
    if crop_id is not None:
        runs = [r for r in runs if r["crop_id"] == crop_id]
    if market_id is not None:
        runs = [r for r in runs if r["market_id"] == market_id]
    return sorted(runs, key=lambda r: r["training_date"], reverse=True)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--crop", type=int, required=True)
    p.add_argument("--market", type=int, required=True)
    p.add_argument("--csv", default=None, help="defaults to the configured dataset path")
    p.add_argument("--horizon", type=int, default=HORIZON)
    a = p.parse_args(argv)

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    record = run_training(a.crop, a.market, a.csv, a.horizon)
    print(json.dumps(record, indent=2))
    return 0 if record["training_status"] == "success" else 1


if __name__ == "__main__":
    sys.exit(main())
