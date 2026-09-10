# Price history CSV — format spec

This is the only input the ARIMA training script accepts. One file holds every
crop/market series; the trainer slices out the pair it needs.

## Columns

Header row required, exact names, exact order:

```
crop_id,market_id,price_date,min_price,max_price,modal_price
```

| Column | Type | Rules |
|---|---|---|
| `crop_id` | integer | Must exist in the `crops` table. See ID table below. |
| `market_id` | integer | Must exist in the `markets` table. |
| `price_date` | `YYYY-MM-DD` | One row per crop+market+date. No time component. |
| `min_price` | decimal | NPR per kg. Must be > 0. |
| `max_price` | decimal | NPR per kg. Must be > 0. |
| `modal_price` | decimal | NPR per kg, the **only column the model trains on**. Must be > 0, and should sit between min and max. |

No quoting, no thousands separators, no currency symbols, no blank trailing
columns. Two decimal places is plenty.

## Example

```csv
crop_id,market_id,price_date,min_price,max_price,modal_price
1,1,2026-05-13,86.07,94.73,90.32
1,1,2026-05-14,85.52,94.92,89.55
1,1,2026-05-15,86.49,95.45,90.60
```

## IDs currently in the database

Crops: `1` Rice (Basmati), `2` Rice (Local), `3` Potato, `4` Onion
Markets: `1` Kalimati

Only crop/market pairs with data get a model. If new crops or markets are
needed, they must be inserted in the app first — the trainer does not create
them.

## Length and continuity

- **Minimum 24 rows per crop/market series** (`2 × horizon + 10`, horizon = 7).
  Anything shorter is rejected outright.
- **~120 rows (4 months) is what the demo uses.** More is better; ARIMA on 24
  points forecasts noise.
- Daily rows. Gaps of **up to 7 days** are filled by interpolation; a gap longer
  than 7 days splits the series and the data before it is dropped. So do not
  hand over a file with month-long holes.
- Duplicate crop+market+date rows: the last one wins, silently. Better to not
  have them.

## What the cleaner does to the data (so nobody is surprised)

Handled automatically in [`pipeline.py`](app/preprocessing/pipeline.py) — the
partner does not need to pre-clean:

- Non-numeric or `<= 0` prices become missing, then get interpolated.
- Per-series, per-column IQR outlier **clipping** (k = 3.0). Extreme values are
  pulled to the bound, not deleted.
- Rows missing `price_date`, `modal_price`, `crop_id`, or `market_id` are dropped.

What it does **not** fix: wrong IDs, wrong date format, wrong column names,
prices in the wrong unit. Those either crash the run or silently train a bad
model.

## Handing the file over

Save as `ml-service/datasets/prices.csv`, then per crop/market pair:

```bash
cd ml-service
./venv/Scripts/python.exe -m app.training.trainer datasets/prices.csv --crop 1 --market 1 --model arima
```
