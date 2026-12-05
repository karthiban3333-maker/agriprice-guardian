# AgriPrice Guardian — API Documentation (v2)

Interactive Swagger UI is served at `/docs` (`http://127.0.0.1:8000/docs`).

## Authentication & Profile
- `POST /api/auth/guest` — Create Guest Farmer session (`role="farmer"`, `is_guest=true`, 30-day JWT).
- `POST /api/auth/otp/send`, `POST /api/auth/otp/verify` — Phone OTP flow with rate limits, 5-min expiry, 5-attempt cap, `DEMO_OTP` override, and in-place Guest upgrade.
- `POST /api/auth/pin/set`, `POST /api/auth/pin/login` — 4-digit PIN auth (locks after 5 wrong attempts until OTP reset).
- `POST /api/auth/register`, `POST /api/auth/login` — Legacy farmer registration/login (`30d` JWT).
- `POST /api/auth/admin/login` — Administrator email/password login (`role="admin"` required, `24h` JWT).
- `GET /api/auth/me`, `PATCH /api/auth/me` — Read/update own profile (role modification blocked).

## Mandi Dealer & Two-Way Buyer Matching
- `POST /api/dealer/register` — Phone OTP dealer registration (`status="pending"` awaiting admin approval).
- `GET /api/dealer/profile`, `GET/POST/PATCH/DELETE /api/dealer/bids` — Dealer profile and daily buy bids (auto-expires past `valid_until`).
- `POST /api/crops/custom` — Add custom crop with Tamil/English alias deduplication (`crop_aliases.py`).
- `GET /api/dealer/stock-search?crop=&radius_km=` — Search nearby ready farmer stock (shortened name, no phone).
- `GET/POST/PATCH /api/dealer/interests` — Dealer interest inbox & accept/decline.
- `GET/POST/PATCH/DELETE /api/stock` — Farmer ready-harvest stock CRUD (requires verified phone account).
- `GET /api/matching/best-buyers?stock_id=` — Rank approved dealer bids by `Estimated Net Return = Gross − Transport − Spoilage`.
- `GET/POST/PATCH /api/farmer/interests` — Farmer interest requests & mutual acceptance (`counterparty_phone` revealed ONLY when `status=="accepted"`).

## Farmer Decision & Market Intelligence
- `POST /api/advisor/recommend` (Farmer only) — Sell-or-Hold Advisor combining forecast, transport, storage, `crop_shelf_life`, and Open-Meteo weather penalties.
- `GET /api/weather/mandi/{id}` — 7-day Open-Meteo daily forecast + risk level (`Low` / `Medium` / `High` / `Unavailable`) with 3-hour cache.
- `GET /api/prices/fair-meter` — Compares latest verified price against 30-day DB average and any admin-entered `reference_prices`.
- `GET /api/mandis/nearby` — Haversine nearby mandis with net-return ranking, color markers, and weather chips.
- `GET /api/prices/latest`, `/history`, `/compare` — Verified wholesale prices & net-return comparison.
- `POST /api/profit/calculate` — Deterministic profit calculator & multi-market ranking.
- `GET /api/predictions`, `POST /api/predictions/generate` — 3-day / 7-day RandomForest or Moving Average forecasts.
- `GET /api/anomalies`, `POST /api/anomalies/analyze` — Z-score market glut analysis.
- `GET/POST/PATCH/DELETE /api/alerts`, `GET/PATCH /api/notifications` — Deduplicated alert rules and inbox.
- `GET/POST /api/group-sell`, `POST /api/group-sell/{id}/join`, `DELETE /api/group-sell/{id}/leave`, `DELETE /api/group-sell/{id}` (Farmer only) — District shared transport coordination (privacy-safe: first name, village, quantity only).

## Administrator Endpoints (`role="admin"` required)
- `GET /api/admin/dashboard`, `/farmers`, `PATCH /api/admin/farmers/{id}/status`
- `POST/PATCH /api/admin/crops`, `PUT /api/admin/crops/{id}/shelf-life`
- `POST/PATCH /api/admin/mandis`
- `GET/POST /api/admin/prices`, `POST /api/admin/prices/import` (Pandas CSV), `POST /api/admin/prices/sync-agmarknet`, `PATCH /api/admin/prices/{id}/verify`
- `GET/POST/DELETE /api/admin/reference-prices`
- `GET /api/admin/dealers`, `PATCH /api/admin/dealers/{id}/status` — Approve or reject Mandi Dealers.
- `GET /api/admin/bids`, `PATCH /api/admin/bids/{id}/flag` — Moderate & flag dealer buy bids into Anomaly Monitoring.
- `GET /api/admin/imports`, `/anomalies`, `/alerts`
