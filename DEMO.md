# Mid-Defense Demo Runbook

## 1. Start all three services (separate terminals, in this order)

```bash
# Terminal 1 — backend API (port 5000)
cd server
npm run dev

# Terminal 2 — ML service (port 8000) — the one that's easy to forget
cd ml-service
./venv/Scripts/python.exe -m uvicorn app.main:app --port 8000

# Terminal 3 — frontend (port 5173/5174)
cd client
npm run dev
```

Verify before walking in:
```bash
curl http://localhost:5000/api/v1/auth/login   # any response = backend is up
curl http://localhost:8000/docs                # 200 = ML service is up
```
If the ML service isn't running, Price Prediction returns a `503`. If it's running but no model exists for the picked crop/market, it returns a clean "no trained model" error instead of crashing — not a bug, just an untrained pair (see below).

## 2. Login credentials

| Role | Email | Password |
|---|---|---|
| Admin | test@admin.com | Admin@123 |
| Analyst | test@analyst.com | Analyst@123 |
| Farmer | test@farmer.com | Farmer@123 |

Use **Admin** to show Crop/Market/User management (create/edit/delete visible). Use **Farmer** or **Analyst** to show that those same pages are read-only for non-admins — this is the strongest thing to demonstrate for a role-based-access question.

## 3. Price Prediction — use ONLY these crop/market pairs

Only these have an actually-trained model. Any other crop/market combination will correctly return "no trained model" rather than a fake number — **do not** pick a random crop live. All four are on the same market, Kalimati, with ~4 months of daily price history (2026-05-13 to 2026-09-09).

| Crop | Market |
|---|---|
| Rice (Basmati) | Kalimati |
| Rice (Local) | Kalimati |
| Potato | Kalimati |
| Onion | Kalimati |

## 4. Suggested walkthrough order

1. **Login** as Farmer → show Dashboard (real data: stat cards, price trend chart, recommendations).
2. **Price Prediction** → pick Rice (Basmati) / Kalimati / 7 days → Generate → walk through forecast chart, confidence, SELL/HOLD/MONITOR recommendation and its reasoning.
3. **Prediction History** → show the persisted record from step 2.
4. **Price Records** → filters, search, pagination (read-only as farmer).
5. **Logout**, login as **Admin** → **Crops** / **Markets** / **Price Records** → show Add/Edit/Delete now available.
6. **User Management** / **Roles & Permissions** → the admin-only section.
7. **Profile** page (avatar menu, top right) → change password flow.

## 5. Known gaps — don't demo these, be ready to explain if asked

- **Only 3 crop/market pairs have trained models.** Training the rest needs real historical data (months of daily prices) and is a manual two-step CLI process (`preprocess` → `train`), not automated in the app yet — this is an honest, defensible answer if asked ("what's left to finish").
- **Reports "Export PDF"** uses the browser print dialog — functional but not a real PDF generation service.
- **Model retraining is CLI-only** — the `/api/v1/train` endpoint in the ML service is a stub. Framed correctly this is a legitimate "future work" item, not a bug.
