# AgriPrice Guardian — System Architecture (v2)

## Overview
AgriPrice Guardian is a full-stack agricultural market intelligence platform built with React 18 + Vite 6 + Tailwind CSS, FastAPI + SQLAlchemy, Supabase PostgreSQL (with local SQLite demo fallback), Scikit-learn/Pandas ML modules, Open-Meteo weather integration, and progressive 3D WebGL enhancements.

## Layered Architecture
1. **Presentation & Progressive 3D Layer (`frontend/`)**
   - Route-split (`React.lazy + Suspense`) Farmer, Mandi Dealer, and Admin portals with strict role guards (`farmer`, `dealer`, `admin`).
   - Bilingual `en` / `ta` (`Inter` + `Noto Sans Tamil`), CSS-variable Dark Mode, and `PreferencesContext` (`Reduce Effects`, `prefers-reduced-motion`, `hardwareConcurrency <= 4`, `deviceMemory <= 4`, WebGL availability, `devicePixelRatio` capped at `1.5`, offscreen/hidden-tab pause).
   - Lazy-loaded 3D chunks: `Mandi3DMap` (MapLibre GL + deck.gl), `LandingHero3D` (R3F), `PriceComparison3DChart` (R3F).
   - Offline-First PWA (`vite-plugin-pwa`) caching app shell and GET market/mandi/crop responses with `StaleWhileRevalidate`; write actions explicitly blocked offline.

2. **API & Security Layer (`backend/app/`)**
   - Modular FastAPI routers: `auth`, `crops`, `mandis`, `prices`, `profit`, `predictions`, `anomalies`, `alerts`, `notifications`, `farmer`, `admin`, `advisor`, `weather`, `group_sell`, `dealer`, `stock`.
   - PBKDF2-SHA256 password/PIN/OTP hashing (210,000 iterations) + HS256 JWT verification (`30d` farmer/dealer, `24h` admin) + pluggable `SMSProvider` (`console`, `fast2sms`, `msg91`).
   - Strict role guards (`require_farmer`, `require_registered_farmer`, `require_dealer`, `require_admin`).

3. **Intelligence & Business Logic (`backend/app/services/`, `backend/ml/`)**
   - **Sell-or-Hold Advisor (`services/advisor.py`)**: Evaluates `h = 0..min(shelf_life, 7)` across eligible nearby mandis factoring price forecast, transport, storage, admin-editable spoilage rate, and Open-Meteo weather penalty. Recommends `HOLD` only above configurable safety uplift threshold (`max(3%, ₹1/qtl)`).
   - **Weather Risk (`services/weather.py`)**: Fetches 7-day daily precip probability, precip sum, and max temperature from Open-Meteo with 3-hour memory + `weather_cache` DB caching and graceful degradation.
   - **ML Forecasting & Glut Detection (`ml/predict.py`, `ml/train_model.py`, `ml/anomaly_detection.py`)**: `RandomForestRegressor` with strictly past-only lag features, chronological 80/20 split, Moving Average fallback, and Z-score oversupply detection.

4. **Database Layer (`database/schema.sql`)**
   - **Database Schema**: 15 existing tables plus `otp_verifications`, `dealer_profiles`, `buy_bids`, `farmer_stocks`, and `interests` (total 20 tables with RLS policies in `database/schema.sql`).
