# AgriPrice Guardian — API Documentation

Interactive Swagger UI is served automatically by FastAPI at `/docs` (e.g., `http://127.0.0.1:8000/docs`) and ReDoc at `/redoc`.

## Authentication
- `POST /api/auth/register` — Public farmer registration (enforces `role="farmer"`).
- `POST /api/auth/login` — Farmer login returning Bearer JWT and profile.
- `POST /api/auth/admin/login` — Administrator login (`role="admin"` required).
- `GET /api/auth/me` — Fetch current authenticated user profile.
- `PATCH /api/auth/me` — Update current user profile (role changes blocked).

## Crops & Mandis
- `GET /api/crops` — List active crops.
- `GET /api/farmer/crops` — List farmer's selected crops (Farmer only).
- `POST /api/farmer/crops` — Add/update crop and expected quantity (Farmer only).
- `DELETE /api/farmer/crops/{id}` — Remove farmer crop (Farmer only).
- `GET /api/mandis` — List active mandis.
- `GET /api/mandis/nearby` — Nearby mandis ranked by net return with Haversine distance & marker colors.
- `GET /api/mandis/{id}` — Mandi details and latest crop prices.

## Prices, Comparison & Profit
- `GET /api/prices/latest` — Search, filter, and sort verified market prices.
- `GET /api/prices/history` — Historical price series for crop/mandi.
- `GET /api/prices/compare` — Multi-mandi comparison ranked by estimated net return.
- `POST /api/profit/calculate` — Profit calculator & multi-market ranking.

## AI / ML & Alerts
- `GET /api/predictions` / `POST /api/predictions/generate` — 3-day or 7-day forecast (RandomForest / Moving Average / Insufficient data notice).
- `GET /api/anomalies` / `POST /api/anomalies/analyze` — Z-score market glut analysis.
- `GET /api/alerts`, `POST /api/alerts`, `PATCH /api/alerts/{id}`, `DELETE /api/alerts/{id}` — Farmer price alert CRUD.
- `GET /api/notifications`, `PATCH /api/notifications/{id}/read`, `PATCH /api/notifications/read-all` — In-app notification inbox.

## Administrator Endpoints (`role="admin"` required)
- `GET /api/admin/dashboard` — System statistics & recent imports.
- `GET /api/admin/farmers`, `PATCH /api/admin/farmers/{id}/status` — Farmer oversight.
- `POST /api/admin/crops`, `PATCH /api/admin/crops/{id}` — Crop catalog management.
- `POST /api/admin/mandis`, `PATCH /api/admin/mandis/{id}` — Mandi management.
- `GET /api/admin/prices`, `POST /api/admin/prices` — Market price listing & manual entry (invokes alert engine).
- `POST /api/admin/prices/import` — Pandas CSV upload & validation.
- `POST /api/admin/prices/sync-agmarknet` — Official data.gov.in AGMARKNET sync adapter.
- `PATCH /api/admin/prices/{id}/verify` — Verify/reject/correct price records with audit trail.
- `GET /api/admin/imports`, `GET /api/admin/anomalies`, `GET /api/admin/alerts` — Monitoring & audit logs.
