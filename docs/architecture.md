# AgriPrice Guardian — System Architecture

## Overview
AgriPrice Guardian is a full-stack agricultural market intelligence platform built with a React + Vite frontend, a Python FastAPI backend, SQLAlchemy ORM (supporting Supabase PostgreSQL with Row Level Security and a zero-config SQLite local demo mode), and Scikit-learn / Pandas intelligence modules.

## Layered Architecture
1. **Presentation Layer (`frontend/`)**
   - Role-separated routing (`farmer` vs `admin`).
   - English & Tamil (`en` / `ta`) language support for core farmer workflows.
   - Interactive Leaflet + OpenStreetMap geospatial view and Recharts time-series visualizations.
   - Responsive breakpoints: Desktop (`1440px`), Tablet (`768px`–`1024px`), Mobile (`360px`–`390px` with bottom navigation).

2. **API & Security Layer (`backend/app/`)**
   - Modular FastAPI routers: `auth`, `crops`, `mandis`, `prices`, `profit`, `predictions`, `anomalies`, `alerts`, `notifications`, `farmer`, `admin`.
   - PBKDF2-SHA256 password hashing (210,000 iterations) + HS256 JWT verification (compatible with Supabase Auth JWTs via `SUPABASE_JWT_SECRET`).
   - Strict role guards (`require_farmer`, `require_admin`) preventing privilege escalation or cross-farmer access.

3. **Intelligence & Business Logic (`backend/app/services/`, `backend/ml/`)**
   - **Profit Optimization**: Deterministic ranking using `Net Return = Quantity × (Modal Price − Transport Cost − Other Expenses)` and Haversine straight-line distance.
   - **Price Forecasting (`ml/predict.py`, `ml/train_model.py`)**: `RandomForestRegressor` with strictly past lag features (`prev_1d`, `prev_3d`, `ma_7d`, `ma_30d`, `month`, `dayofweek`, `prev_arrival`) and chronological 80/20 split. Falls back to `7-Day Moving Average Baseline` when `< 35` samples or returns explicit insufficient-data message when `< 10` samples.
   - **Market Glut Detection (`ml/anomaly_detection.py`)**: Z-score anomaly detection requiring corroborated arrival surges (`Z >= 1.5`) and simultaneous price declines (`Z <= -1.2` or `>= 10%` drop) before issuing a *Potential Market Oversupply Warning*.
   - **Deduplicated Alert Engine (`services/alert_engine.py`)**: Evaluates 5 alert conditions on price creation/verification and enforces `(user_id, alert_id, market_price_id)` uniqueness.
   - **CSV Import (`services/csv_importer.py`)**: Pandas schema validation, commodity/mandi normalization, duplicate rejection, and automatic outlier flagging.

4. **Database Layer (`database/schema.sql`, `app/models/models.py`)**
   - 10 normalized tables: `profiles`, `crops`, `mandis`, `market_prices`, `farmer_crops`, `price_alerts`, `notifications`, `transport_costs`, `predictions`, `data_imports`.
   - PostgreSQL Row Level Security policies in `database/schema.sql`.
