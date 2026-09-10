"""Preprocessing report — what condition the raw data was in, and what
preprocess() did about it. Counts are computed on the raw input so the report
reflects the data as handed over, not what was already fixed.

Usage: python -m app.preprocessing.report datasets/prices.csv
"""

import argparse
import sys
from typing import Dict

import pandas as pd

from app.preprocessing.pipeline import DATE, KEYS, NUMERIC, infer_freq, preprocess


def build_report(raw: pd.DataFrame) -> dict:
    cleaned = preprocess(raw)

    raw_dates = pd.to_datetime(raw[DATE], errors="coerce", format="mixed") if DATE in raw else pd.Series(dtype="datetime64[ns]")
    missing_values = {col: int(raw[col].isna().sum()) for col in raw.columns}
    duplicates = int(raw.duplicated(subset=[*KEYS, DATE]).sum()) if {*KEYS, DATE} <= set(raw.columns) else None
    invalid_prices = {
        col: int((pd.to_numeric(raw[col], errors="coerce") <= 0).sum()) for col in NUMERIC if col in raw.columns
    }
    outliers_by_series = (
        {f"crop{c}_market{m}": int(n) for (c, m), n in cleaned.groupby(KEYS)["is_outlier"].sum().items()}
        if "is_outlier" in cleaned
        else {}
    )

    return {
        "raw_observations": int(len(raw)),
        "cleaned_observations": int(len(cleaned)),
        "date_range": [str(raw_dates.min().date()), str(raw_dates.max().date())] if raw_dates.notna().any() else None,
        "missing_values": missing_values,
        "duplicate_rows": duplicates,
        "invalid_or_negative_prices": invalid_prices,
        "outliers_by_series": outliers_by_series,
        "total_outliers": int(sum(outliers_by_series.values())),
        "crops": sorted(raw["crop_id"].unique().tolist()) if "crop_id" in raw else [],
        "markets": sorted(raw["market_id"].unique().tolist()) if "market_id" in raw else [],
        "frequency_and_gaps_by_series": _frequency_and_gaps(raw),
    }


def _frequency_and_gaps(raw: pd.DataFrame) -> Dict[str, dict]:
    """For each crop/market series: detected frequency and how many calendar
    periods in its own date range have no observation at all."""
    if DATE not in raw or not set(KEYS) <= set(raw.columns):
        return {}
    dates = pd.to_datetime(raw[DATE], errors="coerce", format="mixed")
    tmp = raw.assign(**{DATE: dates}).dropna(subset=[DATE, *KEYS])

    out = {}
    for keys, g in tmp.groupby(KEYS):
        d = g[DATE].drop_duplicates().sort_values()
        freq = infer_freq(d)
        expected = pd.date_range(d.min(), d.max(), freq=freq)
        out[f"crop{keys[0]}_market{keys[1]}"] = {
            "frequency": freq,
            "expected_periods": int(len(expected)),
            "observed_periods": int(len(d)),
            "missing_periods": int(len(expected) - len(d)),
        }
    return out


def print_report(report: dict) -> None:
    print(f"observations: {report['raw_observations']} raw -> {report['cleaned_observations']} cleaned")
    print(f"date range: {report['date_range']}")
    print(f"duplicate rows: {report['duplicate_rows']}")
    print(f"missing values by column: {report['missing_values']}")
    print(f"invalid/negative prices by column: {report['invalid_or_negative_prices']}")
    print(f"outliers: {report['total_outliers']} total {report['outliers_by_series']}")
    print(f"crops: {report['crops']}")
    print(f"markets: {report['markets']}")
    print("frequency / calendar gaps by series:")
    for series, info in report["frequency_and_gaps_by_series"].items():
        print(f"  {series}: {info}")


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("csv")
    a = p.parse_args(argv)
    print_report(build_report(pd.read_csv(a.csv)))


if __name__ == "__main__":
    sys.exit(main())
