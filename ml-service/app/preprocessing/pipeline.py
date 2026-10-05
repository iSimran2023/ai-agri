"""Clean historical crop price CSV -> forecasting-ready CSV.

Usage: python -m app.preprocessing.pipeline raw.csv cleaned.csv
Input columns: crop_id, market_id, price_date, min_price, max_price, modal_price

Output of preprocess() is shared by every model (ARIMA, SARIMA, XGBoost): each
picks the columns it needs (a bare `modal_price` series for the statsmodels
models, the lag/roll/calendar columns for XGBoost) from the same cleaned frame.
"""

import argparse
import sys
from typing import Dict, Tuple

import numpy as np
import pandas as pd

KEYS = ["crop_id", "market_id"]
DATE = "price_date"
TARGET = "modal_price"
NUMERIC = ["min_price", "max_price", "modal_price"]
PRICE_UNIT = "NPR per kg"  # fixed for this dataset — see DATA_FORMAT.md


def infer_freq(dates: pd.Series) -> str:
    """Infer sampling frequency from observed (possibly irregular) dates.

    ponytail: a median-gap heuristic, not a full seasonality detector — good
    enough to tell daily mandi reporting from weekly. Upgrade to pd.infer_freq
    with a fallback chain if a third cadence shows up.
    """
    diffs = pd.Series(dates).sort_values().diff().dropna()
    if diffs.empty:
        return "D"
    median_days = diffs.dt.days.median()
    return "W" if median_days >= 6 else "D"


def _fill_short_gaps(s: pd.Series, max_gap: int) -> pd.Series:
    """Time-interpolate runs of up to max_gap missing values; leave longer runs
    entirely empty. pandas' interpolate(limit=N) alone would still fill the
    first N days of a long gap, fabricating prices into the edge of a hole."""
    na = s.isna()
    run_len = na.groupby((~na).cumsum()).transform("sum")  # length of the gap each NaN sits in
    filled = s.interpolate("time", limit_area="inside")
    return filled.where(~na | (run_len <= max_gap))


def preprocess(df, iqr_k=3.0, max_gap=7):
    missing = {DATE, TARGET, *KEYS} - set(df.columns)
    if missing:
        raise ValueError(f"missing columns: {sorted(missing)}")

    if "unit" in df.columns and df["unit"].nunique(dropna=True) > 1:
        # No conversion table exists because every dataset seen so far ships
        # one unit (PRICE_UNIT); mixed units need a real conversion, not a guess.
        raise ValueError(f"mixed price units in input: {sorted(df['unit'].dropna().unique().tolist())}")

    df = df.copy()
    df[DATE] = pd.to_datetime(df[DATE], errors="coerce", format="mixed")
    for col in NUMERIC:
        if col in df:
            df[col] = pd.to_numeric(df[col], errors="coerce")
            df.loc[df[col] <= 0, col] = np.nan  # a free crop is a typo, not a price

    df = df.dropna(subset=[DATE, TARGET, *KEYS])
    # last write wins on duplicate crop/market/day, same rule as the DB upsert
    df = df.sort_values([*KEYS, DATE]).drop_duplicates([*KEYS, DATE], keep="last")

    out = []
    for keys, g in df.groupby(KEYS, sort=False):
        freq = infer_freq(g[DATE])
        seasonal_lag = 7 if freq == "D" else 4  # one calendar week either way

        g = g.set_index(DATE).asfreq(freq)  # continuous index at the series' own cadence
        g[KEYS] = keys

        # outliers: per-series, per-column IQR; clipped not dropped (keeps the date grid).
        # min/max/modal sit on different levels, so each gets its own bounds.
        cols = [c for c in NUMERIC if c in g]
        for col in cols:
            q1, q3 = g[col].quantile([0.25, 0.75])
            iqr = q3 - q1
            # flat series have IQR 0 — clipping to it would flag every wiggle as an outlier
            lo, hi = (q1 - iqr_k * iqr, q3 + iqr_k * iqr) if iqr > 0 else (-np.inf, np.inf)
            if col == TARGET:
                g["is_outlier"] = (g[col] < lo) | (g[col] > hi)
            g[col] = g[col].clip(lo, hi)

        g[cols] = g[cols].apply(_fill_short_gaps, max_gap=max_gap)
        g = g.dropna(subset=[TARGET])  # gaps longer than max_gap stay holes, not fiction — never fabricated

        # per-series z-score: crops/markets live on different price scales
        std = g[TARGET].std()
        g[f"{TARGET}_z"] = (g[TARGET] - g[TARGET].mean()) / (std if std else 1.0)

        g["lag_1"] = g[TARGET].shift(1)
        g[f"lag_{seasonal_lag}"] = g[TARGET].shift(seasonal_lag)
        g["roll_7"] = g[TARGET].shift(1).rolling(7, min_periods=1).mean()
        g["dayofweek"] = g.index.dayofweek
        g["month"] = g.index.month
        g["freq"] = freq
        out.append(g)

    if not out:
        return df.iloc[:0]
    return pd.concat(out).rename_axis(DATE).reset_index().sort_values([*KEYS, DATE]).reset_index(drop=True)


def by_crop(df: pd.DataFrame) -> Dict[int, pd.DataFrame]:
    """Split a cleaned dataset into one DataFrame per crop (all its markets)."""
    return {crop_id: g.reset_index(drop=True) for crop_id, g in df.groupby("crop_id")}


def by_market(df: pd.DataFrame) -> Dict[int, pd.DataFrame]:
    """Split a cleaned dataset into one DataFrame per market (all its crops)."""
    return {market_id: g.reset_index(drop=True) for market_id, g in df.groupby("market_id")}


def by_series(df: pd.DataFrame) -> Dict[Tuple[int, int], pd.DataFrame]:
    """Split into one DataFrame per (crop, market) pair — the unit each model trains on."""
    return {keys: g.reset_index(drop=True) for keys, g in df.groupby(KEYS)}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("src")
    p.add_argument("dst")
    p.add_argument("--iqr-k", type=float, default=3.0, help="IQR multiplier for outliers")
    p.add_argument("--max-gap", type=int, default=7, help="max days to interpolate across")
    a = p.parse_args(argv)

    df = preprocess(pd.read_csv(a.src), a.iqr_k, a.max_gap)
    df.to_csv(a.dst, index=False)
    print(f"{len(df)} rows -> {a.dst} ({int(df['is_outlier'].sum())} outliers clipped)")


if __name__ == "__main__":
    sys.exit(main())
