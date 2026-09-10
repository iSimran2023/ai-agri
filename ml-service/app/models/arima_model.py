"""ARIMA forecaster. Logic unchanged from the original app/ml/training/arima.py —
only moved behind the BaseForecastModel interface."""

import itertools
import warnings
from typing import Optional, Tuple

import pandas as pd
from statsmodels.tsa.arima.model import ARIMA

from app.models.base_model import BaseForecastModel

GRID = list(itertools.product(range(3), range(3), range(3)))  # p,d,q in 0..2


class ArimaModel(BaseForecastModel):
    name = "arima"

    def __init__(self, order: Optional[Tuple[int, int, int]] = None):
        self.order = order
        self.fit_result_ = None

    def fit(self, series: pd.Series) -> "ArimaModel":
        order = self.order or self._pick_order(series)
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")  # statsmodels is loud about non-convergence
            self.fit_result_ = ARIMA(series, order=order).fit()
        self.order = order
        return self

    def forecast(self, horizon: int) -> pd.DataFrame:
        f = self.fit_result_.get_forecast(horizon)
        out = f.conf_int()
        out.columns = ["lower", "upper"]
        out.insert(0, "predicted_price", f.predicted_mean)
        return out

    def _pick_order(self, series: pd.Series) -> Tuple[int, int, int]:
        """Grid-search (p,d,q) by AIC. Hardcoding (1,1,1) is cheaper to write and
        usually worse; 27 fits on a few thousand points costs seconds."""
        best = (float("inf"), (1, 1, 1))
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            for order in GRID:
                try:
                    aic = ARIMA(series, order=order).fit().aic
                except Exception:
                    continue  # non-stationary/non-invertible combos just lose
                if aic < best[0]:
                    best = (aic, order)
        return best[1]
