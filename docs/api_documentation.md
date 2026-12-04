# AgriPrice Guardian — API Documentation (v2)

Interactive Swagger UI is served at `/docs` (`http://127.0.0.1:8000/docs`).

## Authentication & Profile
- `POST /api/auth/register` — Public farmer registration (`role="farmer"` enforced).
- `POST /api/auth/login` — Farmer login returning Bearer JWT.
- `POST /api/auth/admin/login` — Administrator login (`role="admin"` required).
- `GET /api/auth/me`, `PATCH /api/auth/me` — Read/update own profile (role modification blocked).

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
- `GET /api/admin/imports`, `/anomalies`, `/alerts`
