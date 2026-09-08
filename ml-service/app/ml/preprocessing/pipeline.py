"""Clean historical crop price CSV -> forecasting-ready CSV.

Usage: python -m app.ml.preprocessing.pipeline raw.csv cleaned.csv
Input columns: crop_id, market_id, price_date, min_price, max_price, modal_price
"""

import argparse
import sys

import numpy as np
import pandas as pd

KEYS = ["crop_id", "market_id"]
DATE = "price_date"
TARGET = "modal_price"
NUMERIC = ["min_price", "max_price", "modal_price"]


def preprocess(df, iqr_k=3.0, max_gap=7):
    missing = {DATE, TARGET, *KEYS} - set(df.columns)
    if missing:
        raise ValueError(f"missing columns: {sorted(missing)}")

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
        g = g.set_index(DATE).asfreq("D")  # continuous daily index for forecasting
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

        g[cols] = g[cols].interpolate("time", limit=max_gap, limit_area="inside")
        g = g.dropna(subset=[TARGET])  # gaps longer than max_gap stay holes, not fiction

        # per-series z-score: crops/markets live on different price scales
        std = g[TARGET].std()
        g[f"{TARGET}_z"] = (g[TARGET] - g[TARGET].mean()) / (std if std else 1.0)

        g["lag_1"] = g[TARGET].shift(1)
        g["lag_7"] = g[TARGET].shift(7)
        g["roll_7"] = g[TARGET].shift(1).rolling(7, min_periods=1).mean()
        g["dayofweek"] = g.index.dayofweek
        g["month"] = g.index.month
        out.append(g)

    if not out:
        return df.iloc[:0]
    return pd.concat(out).rename_axis(DATE).reset_index()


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
