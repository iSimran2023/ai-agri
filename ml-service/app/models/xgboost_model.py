"""XGBoost forecaster. No native multi-step or interval support, so this model
forecasts recursively (each predicted day feeds the lag/rolling features for
the next). Feature engineering itself lives in app/preprocessing/features.py
and is shared with training — fit() and forecast() build features the exact
same way, so there is no separate, driftable "inference version" of a lag or
rolling calculation.
"""

from typing import List, Optional

import pandas as pd
from xgboost import XGBRegressor

from app.models.base_model import BaseForecastModel
from app.preprocessing.features import FEATURE_VERSION, build_features, build_inference_row, feature_columns
from app.preprocessing.pipeline import DATE, TARGET

MIN_OBSERVATIONS = 20
VALIDATION_FRAC = 0.15  # chronological tail of the training series, reserved for early stopping only
MIN_VALIDATION_ROWS = 5  # below this, a validation split is too noisy to trust — skip it
EARLY_STOPPING_ROUNDS = 20


class XGBoostModel(BaseForecastModel):
    name = "xgboost"

    def __init__(self, n_estimators: int = 200, max_depth: int = 3, learning_rate: float = 0.05):
        """Defaults are deliberately plain — no hyperparameter search runs
        anywhere in this class. Depth 3 and a low learning rate keep a model
        this size from memorizing ~100 rows of daily prices."""
        self._model_kwargs = dict(n_estimators=n_estimators, max_depth=max_depth, learning_rate=learning_rate)
        self.model = XGBRegressor(objective="reg:squarederror", **self._model_kwargs)
        self.history_: Optional[pd.Series] = None
        self.feature_cols_: List[str] = []
        self.feature_version_ = FEATURE_VERSION
        self.residual_std_ = 0.0  # stands in for a real prediction interval

    def fit(self, series: pd.Series) -> "XGBoostModel":
        if series is None or len(series) < MIN_OBSERVATIONS:
            n = 0 if series is None else len(series)
            raise ValueError(f"series too short for XGBoost: {n} observations (need at least {MIN_OBSERVATIONS})")
        if series.isna().any():
            raise ValueError("series contains missing prices; fill or drop gaps before training (see preprocess())")

        frame = pd.DataFrame({TARGET: series})
        frame[DATE] = frame.index
        feats = build_features(frame, TARGET, DATE)
        self.feature_cols_ = feature_columns(feats)

        # Drop only rows with NO usable feature at all (the very first day);
        # XGBoost splits on missing values natively, so partial NaN rows
        # (e.g. price_lag_30 unset on day 10) are still useful training rows.
        usable = feats.dropna(subset=self.feature_cols_, how="all")
        if usable.empty:
            raise ValueError("no rows left with any usable feature after feature engineering")

        # Chronological train/validation split: the validation rows are the
        # MOST RECENT rows of `usable` — later observations than everything
        # the model actually trains on. Used only to stop boosting once
        # held-out error stops improving (early stopping), never to fit
        # parameters, so it never leaks into what the model learns. This is
        # a slice of the *training* series, not the reserved test holdout
        # evaluate() scores separately — the real test window is never seen here.
        n_val = int(len(usable) * VALIDATION_FRAC)
        try:
            if n_val >= MIN_VALIDATION_ROWS:
                train_rows, val_rows = usable.iloc[:-n_val], usable.iloc[-n_val:]
                X, y = train_rows[self.feature_cols_], train_rows[TARGET]
                X_val, y_val = val_rows[self.feature_cols_], val_rows[TARGET]
                self.model = XGBRegressor(
                    objective="reg:squarederror", early_stopping_rounds=EARLY_STOPPING_ROUNDS, **self._model_kwargs
                )
                self.model.fit(X, y, eval_set=[(X_val, y_val)], verbose=False)
            else:
                # Too little data for a trustworthy validation slice — fit on
                # everything usable, no early stopping. Still not a search.
                X, y = usable[self.feature_cols_], usable[TARGET]
                self.model.fit(X, y)
        except Exception as e:
            raise ValueError(f"XGBoost failed to fit: {e}") from e

        fitted_X, fitted_y = usable[self.feature_cols_], usable[TARGET]
        self.history_ = series.copy()
        self.residual_std_ = float((fitted_y - self.model.predict(fitted_X)).std())
        return self

    def forecast(self, horizon: int) -> pd.DataFrame:
        if self.history_ is None:
            raise ValueError("XGBoostModel.forecast() called before fit()")
        if horizon < 1:
            raise ValueError(f"horizon must be >= 1, got {horizon}")

        history = self.history_.copy()
        freq = history.index.freq or pd.infer_freq(history.index) or "D"
        preds = []
        for _ in range(horizon):
            next_date = history.index[-1] + pd.tseries.frequencies.to_offset(freq)
            row = build_inference_row(history, next_date, TARGET, DATE).reindex(columns=self.feature_cols_)
            pred = float(self.model.predict(row)[0])
            preds.append((next_date, pred))
            history.loc[next_date] = pred  # feeds the next step's lag/rolling features

        band = 1.96 * self.residual_std_  # Gaussian band from in-sample residual std
        idx, values = zip(*preds)
        return pd.DataFrame(
            {"predicted_price": values, "lower": [v - band for v in values], "upper": [v + band for v in values]},
            index=pd.Index(idx, name=history.index.name),
        )
