"""Seasonal ARIMA forecaster.

Unlike ArimaModel, this does not assume a fixed seasonal period. It picks one
from the data (STL seasonal-strength scan over a short list of agriculturally
plausible candidates), then runs a small, bounded AIC grid search — not a
blind search over every (p,d,q)(P,D,Q,m) combination.
"""

import itertools
import warnings
from typing import Optional, Tuple

import numpy as np
import pandas as pd
from statsmodels.tsa.seasonal import STL
from statsmodels.tsa.stattools import adfuller
from statsmodels.tsa.statespace.sarimax import SARIMAX

from app.models.base_model import BaseForecastModel

# Candidate seasonal periods to test, in days — not an exhaustive scan of
# every possible period, just the cycles that plausibly exist in daily mandi
# price data: a business week, a calendar week, a fortnight, a month.
CANDIDATE_PERIODS = (5, 7, 14, 30)
SEASONAL_STRENGTH_MIN = 0.6  # STL seasonal-strength threshold (Hyndman & Athanasopoulos); below this, not worth modeling

# (p,q) and (P,Q) grids for the AIC search — d and D are picked separately by
# stationarity tests, not searched, keeping the total fit count bounded.
PQ_GRID = list(itertools.product(range(3), range(3)))          # p,q in 0..2 -> 9 combos
SEASONAL_PQ_GRID = list(itertools.product(range(2), range(2)))  # P,Q in 0..1 -> 4 combos


def _seasonal_strength(series: pd.Series, period: int) -> float:
    """STL seasonal strength: 1 - Var(resid) / Var(seasonal + resid), clipped to [0, 1].
    0 = no seasonal pattern beyond noise, 1 = seasonal component explains everything."""
    stl = STL(series, period=period, robust=True).fit()
    total_var = np.var(stl.seasonal + stl.resid)
    if total_var == 0:
        return 0.0
    return float(max(0.0, min(1.0, 1 - np.var(stl.resid) / total_var)))


def _detect_period(series: pd.Series) -> Tuple[int, float]:
    """Pick the shortest candidate period whose STL seasonal strength clears
    the threshold. Checked shortest-first on purpose: a true weekly cycle
    always also looks "seasonal" at its harmonics (14, 28, ...) since two
    weekly cycles are still a valid, if coarser, seasonal pattern — picking
    the fundamental period instead of a harmonic multiple avoids that trap.
    Returns (period, strength); period=1 means no usable seasonality found."""
    candidates = sorted(p for p in CANDIDATE_PERIODS if len(series) >= 2 * p + 10)
    for period in candidates:
        strength = _seasonal_strength(series, period)
        if strength >= SEASONAL_STRENGTH_MIN:
            return period, strength
    return 1, 0.0


def _detect_d(series: pd.Series) -> int:
    """0 if the ADF test already rejects a unit root (series looks stationary), else 1.
    Capped at 1 — a second difference is rarely needed for daily price series and
    searching it would double the grid for little benefit."""
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            p_value = adfuller(series.dropna())[1]
    except Exception:
        return 1
    return 0 if p_value < 0.05 else 1


class SarimaModel(BaseForecastModel):
    name = "sarima"

    def __init__(
        self,
        order: Optional[Tuple[int, int, int]] = None,
        seasonal_order: Optional[Tuple[int, int, int, int]] = None,
    ):
        """Leave both None to auto-select everything (period, d, D, and a bounded
        (p,q)(P,Q) AIC search). Pass both to skip search entirely and fit exactly
        what was asked for — same contract as ArimaModel."""
        self.order = order
        self.seasonal_order = seasonal_order
        self.fit_result_ = None
        self.selection_: dict = {}  # how order/seasonal_order were chosen — model metadata

    def fit(self, series: pd.Series) -> "SarimaModel":
        if len(series) < 20:
            raise ValueError(f"series too short for SARIMA: {len(series)} observations (need at least 20)")

        if self.order and self.seasonal_order:
            order, seasonal_order = self.order, self.seasonal_order
            self.selection_ = {"method": "user-specified"}
        else:
            order, seasonal_order, selection = self._select(series)
            self.selection_ = selection

        with warnings.catch_warnings():
            warnings.simplefilter("ignore")  # statsmodels is loud about non-convergence
            try:
                self.fit_result_ = SARIMAX(
                    series,
                    order=order,
                    seasonal_order=seasonal_order,
                    enforce_stationarity=False,
                    enforce_invertibility=False,
                ).fit(disp=False)
            except Exception as e:
                raise ValueError(f"SARIMA failed to fit order={order} seasonal_order={seasonal_order}: {e}") from e

        self.order, self.seasonal_order = order, seasonal_order
        return self

    def forecast(self, horizon: int) -> pd.DataFrame:
        if self.fit_result_ is None:
            raise ValueError("SarimaModel.forecast() called before fit()")
        f = self.fit_result_.get_forecast(horizon)
        out = f.conf_int()
        out.columns = ["lower", "upper"]
        out.insert(0, "predicted_price", f.predicted_mean)
        return out

    def _select(self, series: pd.Series) -> Tuple[Tuple[int, int, int], Tuple[int, int, int, int], dict]:
        """Bounded AIC search: period and d/D come from statistical tests, not
        search; only (p,q)x(P,Q) — at most 9x4=36 fits — are grid-searched."""
        period, strength = _detect_period(series)
        d = _detect_d(series)
        seasonal = period > 1
        D = 1 if seasonal else 0

        best_aic, best_order, best_seasonal_order = float("inf"), (1, d, 1), (0, 0, 0, 0)
        seasonal_pq_grid = SEASONAL_PQ_GRID if seasonal else [(0, 0)]
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            for p, q in PQ_GRID:
                for P, Q in seasonal_pq_grid:
                    order = (p, d, q)
                    seasonal_order = (P, D, Q, period) if seasonal else (0, 0, 0, 0)
                    try:
                        aic = SARIMAX(
                            series,
                            order=order,
                            seasonal_order=seasonal_order,
                            enforce_stationarity=False,
                            enforce_invertibility=False,
                        ).fit(disp=False).aic
                    except Exception:
                        continue  # non-convergent combos just lose
                    if aic < best_aic:
                        best_aic, best_order, best_seasonal_order = aic, order, seasonal_order

        if best_aic == float("inf"):
            raise ValueError("SARIMA order search: no (p,d,q)(P,D,Q,m) candidate converged on this series")

        selection = {
            "method": "aic-search",
            "seasonal_period_detected": period,
            "seasonal_strength": round(strength, 3),
            "seasonal_strength_threshold": SEASONAL_STRENGTH_MIN,
            "d_detected_via": "adf-test",
            "aic": round(best_aic, 2),
        }
        return best_order, best_seasonal_order, selection
