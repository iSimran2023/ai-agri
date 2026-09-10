"""Chronological train/validation/test split. Never shuffles — a random split
on time-series data leaks the future into training.

Usage: python -m app.preprocessing.split datasets/prices.csv
"""

import argparse
import sys
from typing import Tuple

import pandas as pd

from app.preprocessing.pipeline import DATE, KEYS, preprocess


def time_split(
    df: pd.DataFrame, train_frac: float = 0.7, val_frac: float = 0.15
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Split each crop/market series by position along its own timeline:
    oldest -> train, middle -> validation, newest -> test.

    Splitting per series (not by one global date cutoff) keeps every split
    non-empty even when series start or end on different dates.
    """
    if not (0 < train_frac < 1) or not (0 <= val_frac < 1) or train_frac + val_frac >= 1:
        raise ValueError("require 0 < train_frac < 1, 0 <= val_frac < 1, train_frac + val_frac < 1")

    train_parts, val_parts, test_parts = [], [], []
    for _, g in df.sort_values([*KEYS, DATE]).groupby(KEYS, sort=False):
        n = len(g)
        n_train = int(n * train_frac)
        n_val = int(n * val_frac)
        train_parts.append(g.iloc[:n_train])
        val_parts.append(g.iloc[n_train : n_train + n_val])
        test_parts.append(g.iloc[n_train + n_val :])

    def concat(parts):
        return pd.concat(parts).reset_index(drop=True) if parts else df.iloc[:0]

    return concat(train_parts), concat(val_parts), concat(test_parts)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("csv")
    p.add_argument("--train-frac", type=float, default=0.7)
    p.add_argument("--val-frac", type=float, default=0.15)
    a = p.parse_args(argv)

    cleaned = preprocess(pd.read_csv(a.csv))
    train, val, test = time_split(cleaned, a.train_frac, a.val_frac)
    for name, part in [("train", train), ("val", val), ("test", test)]:
        rng = (str(part[DATE].min().date()), str(part[DATE].max().date())) if len(part) else (None, None)
        print(f"{name}: {len(part)} rows, {rng[0]} -> {rng[1]}")


if __name__ == "__main__":
    sys.exit(main())
