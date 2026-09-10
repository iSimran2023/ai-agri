"""Common interface every forecasting algorithm implements.

Training, evaluation, and prediction all talk to models only through this
interface — no `if model_name == "arima"` branching outside app/models/.
"""

from abc import ABC, abstractmethod
from typing import ClassVar

import pandas as pd


class BaseForecastModel(ABC):
    """A forecaster fit on one crop/market price series (pd.Series, datetime index)."""

    name: ClassVar[str]  # registry key, e.g. "arima" — also the artifact filename prefix

    @abstractmethod
    def fit(self, series: pd.Series) -> "BaseForecastModel":
        """Fit on the full series. Returns self so calls can chain."""
        raise NotImplementedError

    @abstractmethod
    def forecast(self, horizon: int) -> pd.DataFrame:
        """Forecast `horizon` steps past the end of the fitted series.

        Returns a DataFrame indexed by date with columns:
        predicted_price, lower, upper.
        """
        raise NotImplementedError
