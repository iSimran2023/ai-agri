"""Feature engineering for XGBoost price forecasting.

Every function here is leakage-safe by construction: a feature for row t is
built only from data strictly before t (lags, rolling stats computed on a
shifted series) or from the calendar (deterministic, known in advance — no
future price involved). None of them use the row's own target value.

Two entry points share this logic so training and inference never drift
apart:
- build_training_dataset(cleaned_df): one row per historical observation,
  grouped by (crop_id, market_id) so lags never cross a series boundary.
- build_inference_row(history, target_date): one row for a single future
  date, from the history known so far — what forecast() calls at each step
  of a recursive multi-day forecast.
"""

from typing import Iterable, Optional, Tuple

import numpy as np
import pandas as pd

from app.preprocessing.pipeline import DATE, KEYS, TARGET

# Bump when the feature set or a feature's definition changes. Saved on every
# XGBoost artifact so a loaded model can be checked against the feature code
# that produced it (a config/schema drift, not just a version label).
FEATURE_VERSION = "v1"

LAGS = (1, 3, 7, 14, 30)
ROLLING_MEAN_WINDOWS = (7, 14, 30)
ROLLING_STD_WINDOWS = (7, 30)
PREV_YEAR_LAG = 365
PREV_YEAR_MIN_SPAN_DAYS = 366  # need at least one full year of history for this lag to have a value anywhere


def add_lag_features(df: pd.DataFrame, target: str = TARGET, lags: Iterable[int] = LAGS) -> pd.DataFrame:
    """price_lag_N = price N days before this row. Direct memory of recent
    price — mandi prices are sticky day to day, so yesterday's price is the
    single strongest predictor of today's. Lag 7/14 add last week/fortnight's
    price at the same point in the weekly cycle; lag 30 gives a monthly anchor.

    Leakage-safe: shift(N) with N >= 1 only ever looks backward.
    """
    df = df.copy()
    for lag in lags:
        df[f"price_lag_{lag}"] = df[target].shift(lag)
    return df


def add_rolling_features(
    df: pd.DataFrame,
    target: str = TARGET,
    mean_windows: Iterable[int] = ROLLING_MEAN_WINDOWS,
    std_windows: Iterable[int] = ROLLING_STD_WINDOWS,
) -> pd.DataFrame:
    """rolling_mean_N = average price over the N days *before* this row;
    rolling_std_N = how much it swung. The mean is a noise-robust trend
    baseline (smooths over one noisy market day); the std is a volatility
    signal — a crop whose price has been swinging hard is a riskier forecast
    than one that has been flat, which is exactly what confidence/interval
    sizing needs.

    Leakage-safe: `target.shift(1)` is computed FIRST, so the window for row
    t covers t-1 .. t-N — it never includes row t's own (label) value. Fully
    inlining `.shift(1).rolling(N)` (not `.rolling(N+1)` then dropping a row)
    keeps this obvious from reading the line, not from getting an off-by-one
    right.
    """
    df = df.copy()
    shifted = df[target].shift(1)
    for window in mean_windows:
        df[f"rolling_mean_{window}"] = shifted.rolling(window, min_periods=1).mean()
    for window in std_windows:
        df[f"rolling_std_{window}"] = shifted.rolling(window, min_periods=2).std()
    return df


def add_calendar_features(df: pd.DataFrame, date_col: str = DATE) -> pd.DataFrame:
    """day_of_week / day_of_month / month / quarter: mandi prices often move
    with the calendar — weekly market-day cycles, month-end demand, seasonal
    (festival/harvest) quarters. All four are known for any date, including
    every future date in the forecast horizon, so they carry zero leakage risk.
    """
    df = df.copy()
    dates = df[date_col] if date_col in df.columns else df.index
    dates = pd.DatetimeIndex(dates)
    df["day_of_week"] = dates.dayofweek
    df["day_of_month"] = dates.day
    df["month"] = dates.month
    df["quarter"] = dates.quarter
    return df


def add_seasonal_indicators(df: pd.DataFrame, date_col: str = DATE) -> pd.DataFrame:
    """Cyclical (sin/cos) encoding of day-of-week and month.

    A plain integer day_of_week jumps from 6 back to 0 across a week
    boundary — to a model that reads it as an ordinary number, Sunday (6) and
    Monday (0) look maximally far apart when they are adjacent days. Sin/cos
    encodes the cycle so adjacent days (and adjacent months, Dec/Jan) stay
    close together numerically. Always computable from the date alone, so no
    "sufficient data" gate applies here — unlike previous-year price below.
    """
    df = df.copy()
    dates = pd.DatetimeIndex(df[date_col] if date_col in df.columns else df.index)
    dow = dates.dayofweek.values
    month = dates.month.values
    df["dow_sin"] = np.sin(2 * np.pi * dow / 7)
    df["dow_cos"] = np.cos(2 * np.pi * dow / 7)
    df["month_sin"] = np.sin(2 * np.pi * month / 12)
    df["month_cos"] = np.cos(2 * np.pi * month / 12)
    return df


def add_pct_change(df: pd.DataFrame, target: str = TARGET) -> pd.DataFrame:
    """pct_change_1d = the day-over-day % change as of *yesterday* — i.e.
    (price_lag_1 - price_lag_2) / price_lag_2. Momentum: a crop already
    trending up is more likely to keep drifting up next.

    Leakage-safe by construction: built from shift(1) and shift(2) of the
    target, never from the target itself. (Computing it as
    (price - price_lag_1) / price_lag_1 would silently leak the row's own
    label into its own feature — this is why it is NOT built that way.)
    """
    df = df.copy()
    lag_1 = df[target].shift(1)
    lag_2 = df[target].shift(2)
    df["pct_change_1d"] = (lag_1 - lag_2) / lag_2 * 100
    return df


def add_previous_year_price(df: pd.DataFrame, target: str = TARGET, date_col: str = DATE) -> pd.DataFrame:
    """prev_year_price = price ~365 days ago — a year-over-year anchor for
    crops with an annual growing-season cycle. Only added when the series
    actually spans a full year; on a shorter series the column would be 100%
    NaN dead weight, so it is omitted rather than fabricated.
    """
    df = df.copy()
    dates = df[date_col] if date_col in df.columns else df.index
    span_days = (pd.DatetimeIndex(dates).max() - pd.DatetimeIndex(dates).min()).days
    if span_days >= PREV_YEAR_MIN_SPAN_DAYS:
        df["prev_year_price"] = df[target].shift(PREV_YEAR_LAG)
    return df


def encode_categorical(df: pd.DataFrame, columns: Iterable[str] = KEYS) -> pd.DataFrame:
    """One-hot encode crop_id / market_id.

    Both are nominal IDs, not ordered quantities — crop_id=3 is not "more"
    than crop_id=1. Label/ordinal encoding would hand the model a fake order
    to (maybe) learn around; one-hot avoids inventing one. Cardinality is
    small (a handful of crops/markets), so the extra columns are cheap. Only
    relevant for a dataset spanning multiple crops/markets (e.g. a future
    shared model) — the current per-series models don't need it since
    crop_id/market_id are constant within one series' training data.
    """
    present = [c for c in columns if c in df.columns]
    if not present:
        return df.copy()
    return pd.get_dummies(df, columns=present, prefix=present)


def build_features(df: pd.DataFrame, target: str = TARGET, date_col: str = DATE) -> pd.DataFrame:
    """Run the full feature set on ONE already-sorted single-series frame
    (one crop/market — see build_training_dataset for the multi-series case).
    """
    df = add_lag_features(df, target)
    df = add_rolling_features(df, target)
    df = add_calendar_features(df, date_col)
    df = add_seasonal_indicators(df, date_col)
    df = add_pct_change(df, target)
    df = add_previous_year_price(df, target, date_col)
    return df


FEATURE_PREFIXES = ("price_lag_", "rolling_mean_", "rolling_std_", "pct_change", "prev_year_price")
CALENDAR_COLUMNS = ("day_of_week", "day_of_month", "month", "quarter", "dow_sin", "dow_cos", "month_sin", "month_cos")


def feature_columns(df: pd.DataFrame) -> list:
    """Every engineered feature column build_features() may have produced
    (prev_year_price only appears when the series is long enough) — excludes
    the target, keys, and bookkeeping columns preprocess() also leaves behind."""
    return [
        c
        for c in df.columns
        if c in CALENDAR_COLUMNS or c.startswith(FEATURE_PREFIXES)
    ]


def build_training_dataset(
    cleaned_df: pd.DataFrame, target: str = TARGET, date_col: str = DATE, one_hot_keys: bool = False
) -> Tuple[pd.DataFrame, list]:
    """Feature-engineer every (crop_id, market_id) series in a preprocess()ed
    dataframe and concatenate the results. Grouping first is what prevents a
    lag/rolling feature from crossing a series boundary (e.g. rice's price_lag_1
    silently coming from potato's last row) — never run build_features() on
    the raw multi-series frame directly.

    Chronological order is preserved (never shuffled) so any later train/val/
    test split stays a time-based split, not a random one.

    Returns (feature_df, feature_column_names). Rows with NaN features
    (the first `max(lags)` rows of each series) are left in — XGBoost splits
    on missing values natively — the caller decides whether to drop them.
    """
    missing = {*KEYS, date_col, target} - set(cleaned_df.columns)
    if missing:
        raise ValueError(f"missing columns: {sorted(missing)}")

    parts = []
    for _, g in cleaned_df.sort_values([*KEYS, date_col]).groupby(KEYS, sort=False):
        parts.append(build_features(g.reset_index(drop=True), target, date_col))
    out = pd.concat(parts).reset_index(drop=True) if parts else cleaned_df.iloc[:0]

    cols = feature_columns(out)
    if one_hot_keys:
        out = encode_categorical(out, KEYS)
        cols = cols + [c for c in out.columns if any(c.startswith(f"{k}_") for k in KEYS)]
    return out, cols


def build_inference_row(
    history: pd.Series, target_date, target: str = TARGET, date_col: str = DATE
) -> pd.DataFrame:
    """Build the feature row for ONE future date, from price history known up
    to now. `history` must be a single series' prices (pd.Series, datetime
    index, sorted, no gaps) — exactly what forecast() has after each
    recursive step appends its own prediction.

    Leakage-safe the same way training rows are: `target_date`'s own price is
    unknown (that's what we're forecasting) and is never read — appending a
    NaN placeholder at target_date and reusing build_features() means lag/
    rolling columns for that row are computed purely from `history`, and
    calendar/seasonal columns come only from `target_date` itself.
    """
    if target_date <= history.index[-1]:
        raise ValueError(f"target_date={target_date} must be after the last known date {history.index[-1]}")

    extended = pd.concat([history, pd.Series([np.nan], index=[pd.Timestamp(target_date)])])
    frame = pd.DataFrame({target: extended})
    frame[date_col] = frame.index
    features = build_features(frame, target, date_col)
    return features.iloc[[-1]].drop(columns=[target, date_col])
