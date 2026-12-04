# AgriPrice Guardian — Complete Technical & Product Report

**Project Name:** AgriPrice Guardian — AI-Powered Local Market Intelligence & Farmer Profit Protection Platform  
**Version:** v2.0 (`v2-upgrade` branch)  
**Pilot Region:** Coimbatore & Surrounding Tamil Nadu Mandis (`Tomato`, `Onion`, `Banana`, `Paddy`)  
**Repository Root:** `agriprice-guardian/`

---

## 1. Executive Summary & Problem Statement

Smallholder farmers frequently lose 10–25% of potential income because they sell produce at the nearest market without visibility into:
1. Net returns across nearby mandis **after** deducting transportation and handling costs.
2. Upcoming short-term price movements and post-harvest spoilage trade-offs.
3. Sudden market gluts (oversupply surges) or weather risks that depress modal prices or spoil produce in transit.
4. Accessible, local-language tooling (Tamil + English, mobile-first, offline-resilient).

**AgriPrice Guardian** solves this end-to-end by turning verified/imported market records into **clear, explainable selling decisions** (*"Sell now at Mandi X"* or *"Hold N days, then sell at Mandi Y"*) alongside an audited Administrator data governance portal.

---

## 2. Technology Stack

### Frontend (`frontend/package.json`)
- **Framework & Routing:** React `18.3.1`, Vite `6.4.6` (with `vite-plugin-pwa ^0.21.1`), React Router DOM `7.1.1`
- **Styling & Icons:** Tailwind CSS `3.4.17` (CSS-variable Dark Mode), Inter + Noto Sans Tamil typography, Lucide React `0.468.0`
- **2D & 3D Geospatial:** Leaflet `1.9.4` + React Leaflet `4.2.1` (default 2D fallback), MapLibre GL `^4.7.1` + deck.gl (`@deck.gl/core`, `@deck.gl/layers`, `@deck.gl/mapbox` `^9.0.35`)
- **2D & 3D Charts / WebGL / Motion:** Recharts `2.15.0`, Three.js `^0.169.0` + `@react-three/fiber ^8.17.10` + `@react-three/drei ^9.114.3`, Framer Motion `^11.15.0`
- **HTTP Client:** Axios `1.7.9` (JWT interceptor, offline read-only guard, sync timestamp tracker)

### Backend (`backend/requirements.txt`)
- **API Framework:** FastAPI `>=0.115.0`, Uvicorn `>=0.32.0`, Pydantic `>=2.10.0`, `pydantic-settings >=2.6.0`
- **Database ORM:** SQLAlchemy `>=2.0.36` (supports Supabase PostgreSQL via `DATABASE_URL` and zero-config local SQLite `agriprice_guardian.db` for immediate hackathon preview)
- **Data & ML:** Pandas `>=2.2.3`, NumPy `>=2.1.0`, Scikit-learn `>=1.6.0`, Joblib `>=1.4.2`
- **Security & Networking:** PyJWT `>=2.10.0`, Python `hashlib.pbkdf2_hmac` (SHA-256, 210,000 iterations), HTTPX `>=0.28.0` (Open-Meteo & optional data.gov.in AGMARKNET integration)

---

## 3. How the System Works From Scratch (End-to-End Lifecycle)

### Step 1: Server Boot & Database Initialization
1. On startup (`backend/app/main.py` lifespan hook), SQLAlchemy calls `Base.metadata.create_all(bind=engine)` to ensure all database tables exist (matching `database/schema.sql`).
2. `seed_database(db)` (`backend/app/services/seed_data.py`) idempotently populates:
   - **Preconfigured Administrator:** `admin@agriprice.in` (role=`admin`)
   - **Sample Farmers:** `farmer@agriprice.in` (Pollachi, English UI) and `lakshmi@agriprice.in` (Mettupalayam, Tamil UI)
   - **4 Pilot Crops & Editable Shelf-Life Assumptions (`crop_shelf_life`):**
     - `Tomato` (தக்காளி, Hybrid) — `4` days, `4.5%/day` spoilage assumption
     - `Onion` (வெங்காயம், Small Shallot) — `7` days, `0.8%/day` spoilage assumption
     - `Banana` (வாழை, Poovan) — `5` days, `3.0%/day` spoilage assumption
     - `Paddy` (நெல், ADT-43) — `7` days, `0.2%/day` spoilage assumption
   - **8 Tamil Nadu Mandis** with verified coordinates (`Pollachi Regulated Market`, `Coimbatore MGR Wholesale Market`, `Mettupalayam Vegetable Market`, `Kinathukadavu Regulated Market`, `Udumalpet Regulated Market`, `Tiruppur Regulated Market`, `Erode Regulated Market`, `Oddanchatram Vegetable Market`).
   - **45 Days of Synthetic Demo Market Prices** (`source="Synthetic Demo Data (Coimbatore Pilot)"`, `data_category="demo"`), including intentional oversupply patterns (high arrival + price decline) on `Tomato` at Mettupalayam and `Onion` at Oddanchatram, plus pending Kinathukadavu records for Admin verification testing.
   - **Sample Alerts, Deduplicated Notifications, & Shared Transport Pool** (`Coimbatore` district demo pool).

### Step 2: Authentication & Role-Based Security Flow
- **Farmer Registration (`POST /api/auth/register`):** Publicly accessible; strictly forces `role="farmer"` on the server regardless of payload. Passwords are salted and hashed with PBKDF2-SHA256 (210,000 iterations).
- **Separate Portals:** Farmers authenticate via `/login` (`POST /api/auth/login`); Administrators authenticate exclusively via `/admin/login` (`POST /api/auth/admin/login`). Cross-portal logins are rejected (`403 Forbidden`).
- **Token Verification & Guards (`backend/app/core/security.py`):** Supports HS256 JWT tokens signed with `SECRET_KEY` (and optionally `SUPABASE_JWT_SECRET`). Every protected endpoint enforces `require_farmer` or `require_admin`. `PATCH /api/auth/me` explicitly prevents role elevation.
- **PostgreSQL Row Level Security (`database/schema.sql`):** Enforces ownership policies so farmers can only access/modify their own `farmer_crops`, `price_alerts`, `notifications`, `transport_costs`, and `shared_transport_participants`.

### Step 3: Frontend App Boot & Progressive Enhancement
1. `frontend/src/App.jsx` wraps the app in `PreferencesProvider`, `OfflineProvider`, `AuthProvider`, and `ToastProvider`.
2. Public entry routes (`/`, `/about`, `/features`, `/login`, `/register`, `/admin/login`) load immediately inside a compact `301.84 kB` (`97.58 kB` gzip) initial JS bundle.
3. All Farmer (`/farmer/*`) and Admin (`/admin/*`) routes are lazy-loaded via `React.lazy + Suspense`.
4. All 3D WebGL modules (`LandingHero3D`, `Mandi3DMap`, `PriceComparison3DChart`) live in separate lazy chunks and automatically check hardware/accessibility gates before mounting.

---

## 4. Database Schema (15 Tables in `database/schema.sql` & `models.py`)

| Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- |
| `profiles` | Farmers & Admins | `id`, `email` (unique), `password_hash`, `role` (`farmer`/`admin`), `district`, `village`, `preferred_language` (`en`/`ta`), `latitude`, `longitude`, `is_active` |
| `crops` | Master crop catalog | `id`, `name`, `name_ta`, `variety`, `unit`, `is_active`, unique `(name, variety)` |
| `crop_shelf_life` | Admin-editable spoilage assumptions | `id`, `crop_id` (unique FK), `shelf_life_days`, `spoilage_rate_per_day`, `notes` (`Assumption – editable by admin`) |
| `mandis` | Agricultural markets | `id`, `name`, `name_ta`, `district`, `state`, `latitude`, `longitude`, `market_type`, `is_active` |
| `market_prices` | Historical & recent prices | `id`, `crop_id`, `mandi_id`, `variety`, `min_price`, `max_price`, `modal_price`, `arrival_quantity`, `price_date`, `source`, `data_category`, `verification_status`, unique `(crop_id, mandi_id, variety, price_date, source)` |
| `farmer_crops` | Farmer's tracked crops | `id`, `user_id`, `crop_id`, `expected_quantity`, unique `(user_id, crop_id)` |
| `price_alerts` | User price alert rules | `id`, `user_id`, `crop_id`, `mandi_id` (nullable = all markets), `target_price`, `condition` (5 types), `percentage_threshold`, `is_active` |
| `notifications` | Triggered alert inbox | `id`, `user_id`, `alert_id`, `market_price_id`, `title`, `message`, `triggered_price`, `status` (`unread`/`read`), unique `(user_id, alert_id, market_price_id)` |
| `transport_costs` | Custom farmer mandi expenses | `id`, `user_id`, `mandi_id`, `transport_cost_per_quintal`, `other_cost_per_quintal` |
| `predictions` | Saved ML forecast outputs | `id`, `crop_id`, `mandi_id`, `prediction_date`, `target_date`, `predicted_price`, `lower_price`, `upper_price`, `model_name`, `mae_score`, `trend` |
| `data_imports` | CSV/API import audit logs | `id`, `source`, `file_name`, `total_rows`, `records_imported`, `records_rejected`, `duplicate_records`, `verification_required`, `status`, `imported_by` |
| `weather_cache` | Open-Meteo 3-hour weather cache | `mandi_id` (PK/FK), `payload_json`, `fetched_at` |
| `reference_prices` | Admin-entered benchmark/MSP prices | `id`, `crop_id`, `reference_type`, `price_inr_per_quintal`, `source_name`, `source_url`, `effective_from` |
| `shared_transport_pools` | District group-sell coordination | `id`, `creator_user_id`, `district`, `crop_id`, `mandi_id`, `target_date`, `estimated_total_truck_cost`, `notes`, `status` |
| `shared_transport_participants` | Pool members & quantities | `id`, `pool_id`, `user_id`, `quantity_quintals`, unique `(pool_id, user_id)` |

---

## 5. Complete Feature & Algorithm Reference

### A. Farmer Features (`/farmer/*`)

1. **Farmer Overview (`/farmer` — `FarmerOverviewPage.jsx`, `GET /api/farmer/overview`)**
   - Displays farmer greeting, district/village, KPI stat cards (Selected Crops, Best Net-Return Market with `AnimatedNumber` count-up, Nearby Mandis count, Active Alerts & unread notifications), Fair Price Meter for primary crop, Tilt-enabled Opportunity Cards, 21-day Recharts trend area chart, Leaflet nearby mini-map, and recent notifications.

2. **Sell-or-Hold Advisor (`/farmer/advisor` — `SellOrHoldAdvisorPage.jsx`, `POST /api/advisor/recommend`)**
   - **Algorithm (`backend/app/services/advisor.py`):**
     - Finds eligible active mandis within `max_distance_km` (Haversine straight-line distance) with verified prices in the last 30 days.
     - Evaluates hold horizons `h = 0 .. min(shelf_life_days, 7)`:
       - `h = 0`: uses latest verified `modal_price`.
       - `h > 0`: uses `generate_price_forecast()` (Random Forest or Moving Average baseline); marks `h` unavailable if forecast is unreliable (never invents prices).
       - `spoilage_loss(h) = price(m, h) × spoilage_rate_per_day × h`
       - `storage_cost(h) = storage_cost_per_quintal_per_day × h`
       - `weather_penalty(m, h)` = `price_hint × (0% Low / 1% Medium / 2.5% High)` from Open-Meteo.
       - `net(m, h) = quantity × (price(m, h) − transport(m) − other(m) − storage_cost(h) − spoilage_loss(h) − weather_penalty(m, h))`
     - Recommends **`HOLD N DAYS`** only when `best_hold.net − best_sell_now.net > max(3% × |best_sell_now.net|, ₹1 × quantity)`; otherwise recommends **`SELL NOW`** at the best net-return mandi.
     - If insufficient historical data exists (`< 10` rows), returns `SELL_NOW` with `"Insufficient data for a reliable hold recommendation."` and `confidence="Low"`.
   - **UI:** Large verdict badge, Confidence badge (`High`/`Medium`/`Low`), Weather risk badge, data freshness/category tags, expandable `"Why this recommendation?"` list (EN & TA), and a Recharts net-return-by-hold-day bar chart.

3. **Weather-Aware Risk Engine (`backend/app/services/weather.py`, `GET /api/weather/mandi/{id}`)**
   - Calls free **Open-Meteo** API (no API key needed) for 7-day `precipitation_probability_max`, `precipitation_sum`, and `temperature_2m_max`.
   - Caches results for **3 hours** in both in-memory dict and `weather_cache` DB table.
   - Configurable risk rules:
     - `High`: rain probability `>= 70%` or rain `>= 15 mm` or max temp `>= 40°C`
     - `Medium`: rain probability `>= 40%` or rain `>= 5 mm` or max temp `>= 37°C`
     - `Low`: otherwise
   - Degrades gracefully to `"Weather data unavailable"` (`risk_level="Unavailable"`) if Open-Meteo fails or times out; never fabricates weather.

4. **Nearby Mandis & 3D Price Map (`/farmer/nearby-mandis` — `NearbyMandisPage.jsx`, `Mandi3DMap.jsx`, `GET /api/mandis/nearby`)**
   - Supports browser GPS geolocation (with permission) or manual district selection, crop filter, distance slider (`25–300 km`), and quantity input.
   - Computes **straight-line Haversine distance** (explicitly labeled as estimated straight-line km, never fake road-route traffic) and default transport cost (`₹30 + ₹2.50/km` per quintal).
   - **3D Price Map Mode:** Lazy-loaded MapLibre GL + deck.gl (`ColumnLayer` + `ScatterplotLayer`) over free OpenStreetMap raster tiles:
     - Column height proportional to `modal_price` (documented in scale legend).
     - Color + text status labels: **Green** (Best Net Return), **Yellow** (Competitive), **Red** (Lower Net / Oversupply Risk), **Grey** (No Recent Data).
     - Subtle pulsing ring on the best net-return mandi (desktop only), smooth `flyTo` on mandi selection, hover/tap tooltips with weather risk chip, and pitch/bearing reset button.
     - Mobile optimizations: lower default pitch (`35°` vs `55°`), max 6 visible columns, compact height, no pulse animation.
   - **2D Fallback:** Instant toggle to Leaflet 2D map (automatically forced if WebGL is unavailable or `Reduce Effects` is enabled).

5. **Market Prices & Fair Price Meter (`/farmer/prices` — `MarketPricesPage.jsx`, `FairPriceMeter.jsx`, `GET /api/prices/latest`, `GET /api/prices/fair-meter`)**
   - Search, crop/district/mandi/date filters, price/date sorting, normalized INR/quintal display, and clear source/category badges (`official`, `recent`, `historical`, `demo`).
   - **Fair Price Meter:** Compares latest modal price against the 30-day DB average (`>= 5` records required; otherwise `"Insufficient data"`), classifying as `"Above recent average"` (`>= +4%`), `"Below recent average"` (`<= -4%`), or `"Near recent average"`, and displays any admin-entered `reference_prices` record with source URL.

6. **Price Comparison & 3D Chart (`/farmer/compare` — `PriceComparisonPage.jsx`, `PriceComparison3DChart.jsx`, `GET /api/prices/compare`)**
   - Compares selected mandis ranked strictly by **Estimated Net Return**, not raw modal price.
   - Default 2D Recharts grouped bar chart + lazy-loaded rotatable 3D R3F bar chart (`Days × Mandis`) toggle + full data table.

7. **Profit Calculator (`/farmer/calculator` — `ProfitCalculatorPage.jsx`, `POST /api/profit/calculate`)**
   - Deterministic formula: `Net Return = Quantity × (Modal Price − Transport Cost − Other Expenses)` with Gross Value, Transport Expense, Other Expenses, Net Return, Net/Quintal, manual modal override, and multi-market comparison table clearly labeled `"ESTIMATE ONLY"`.

8. **AI Price Prediction (`/farmer/predictions` — `PricePredictionPage.jsx`, `backend/ml/train_model.py`, `backend/ml/predict.py`)**
   - Features computed strictly from past observations (zero future leakage): `prev_1d`, `prev_3d`, `ma_7d`, `ma_30d`, `month`, `dayofweek`, `prev_arrival`.
   - Chronological 80/20 train/test split using `RandomForestRegressor(n_estimators=120, max_depth=8, random_state=42)`, calculating holdout MAE and saving `.joblib` artifacts under `backend/ml/artifacts/`.
   - Iterative 3-day and 7-day forecasts with `[lower_price, upper_price]` intervals.
   - Automatic fallback to **`7-Day Moving Average Baseline`** when `10 <= N < 35` observations, or explicit `"Insufficient historical data for a reliable forecast."` when `< 10` observations.

9. **Market Glut Detection (`/farmer/glut-detection` — `GlutDetectionPage.jsx`, `backend/ml/anomaly_detection.py`)**
   - Z-score anomaly detection on historical arrivals and modal prices (`>= 10` arrival-paired observations required).
   - Issues **`"Potential Market Oversupply Warning"`** only when corroborated by both arrival surge (`Z >= 1.5`) and simultaneous price decline (`Z <= -1.2` or `>= 10%` below baseline) — never auto-declaring oversupply from a single isolated point without price confirmation.

10. **Price Alerts & Deduplicated Notifications (`/farmer/alerts`, `/farmer/notifications` — `alert_engine.py`)**
    - Supports 5 conditions: `target_reached`, `rises_above`, `drops_below`, `rises_by_percent`, `better_net_return`.
    - Automatically evaluates whenever an admin imports CSV data, publishes a manual price, or verifies a pending record.
    - Enforces `(user_id, alert_id, market_price_id)` uniqueness so duplicate notifications are never sent. Optional browser notification permission prompt with full in-app functionality without push keys.

11. **Tamil & English Voice Assistant (`VoiceAssistant.jsx`, `voiceIntents.js`)**
    - Floating mic/assistant button opening a bottom sheet.
    - Uses browser `SpeechRecognition` (`ta-IN`, `en-IN`) + `speechSynthesis` with editable text box and tappable example chips.
    - Supports Tamil crop aliases (`தக்காளி`, `வெங்காயம்`, `வாழை`, `நெல்`) and intents: Price Lookup, Best Market, Sell-or-Hold Advice, Open Alerts/Notifications. Hides mic gracefully on unsupported browsers (e.g., Firefox).
    - *Privacy Note:* Browser `SpeechRecognition` (Chrome/Edge) may transmit microphone audio to the browser vendor's speech service.

12. **Shared Transport Group Sell (`/farmer/shared-transport` — `SharedTransportPage.jsx`, `group_sell.py`)**
    - District-scoped coordination pools allowing farmers to post/join shared truck dispatches and view live split cost (`estimated_total_truck_cost / total_quintals`).
    - Privacy-enforced: exposes only participant first name, village, and quantity (no phone numbers or emails).

13. **My Crops, Profile, Dark Mode & Reduce Effects**
    - Manage crops and expected harvest quintals (`/farmer/crops`), edit profile/district/coordinates/language (`/farmer/profile`), toggle **English / தமிழ்**, toggle CSS-variable **Dark Mode**, and toggle **Reduce Effects**.

---

### B. Administrator Console Features (`/admin/*`)

1. **Overview (`/admin`):** Live counts of farmers, crops, mandis, total/verified/pending price records, active alerts, notifications, and recent imports.
2. **Farmer Management (`/admin/farmers`):** Search farmers and activate/deactivate accounts.
3. **Crop & Shelf-Life Management (`/admin/crops`):** Add/toggle crops and edit `crop_shelf_life` assumptions (`shelf_life_days`, `spoilage_rate_per_day`, `notes`).
4. **Mandi Management (`/admin/mandis`):** Add/activate/deactivate mandis with GPS coordinates.
5. **Market Price & Reference Price Management (`/admin/prices`):** Filter prices, publish manual verified prices (triggers alert engine immediately), and manage `reference_prices` with source citations.
6. **CSV Data Import & Official Sync (`/admin/import` — `csv_importer.py`, `govt_api.py`):** Pandas validation of uploaded CSVs (<= 5 MB), commodity/mandi normalization, duplicate prevention (no silent overwrites), automatic outlier flagging (`>40%` deviation -> `pending`), detailed import summary, and optional `data.gov.in` AGMARKNET sync when `DATA_GOV_IN_API_KEY` is configured.
7. **Data Verification Queue (`/admin/verification`):** Verify, reject, or correct `min`/`modal`/`max` prices with timestamped `audit_note` trails; verifying triggers the alert engine.
8. **Anomaly Monitoring (`/admin/anomalies`), Alert Monitoring (`/admin/alerts`), Reports (`/admin/reports` — CSV export), & Settings (`/admin/settings`).**

---

## 6. Performance, Accessibility & Offline PWA Architecture

- **Route & 3D Code Splitting (verified `npm run build`):**
  - Initial main bundle (`index.js`): `301.84 kB` (`97.58 kB` gzip)
  - Lazy 3D Hero (`LandingHero3D.js`): `4.72 kB` (`1.82 kB` gzip) + shared `react-three-fiber.esm.js` (`220.75 kB` gzip)
  - Lazy 3D Chart (`PriceComparison3DChart.js`): `136.62 kB` (`49.96 kB` gzip)
  - Lazy 3D Price Map (`Mandi3DMap.js`): `1,620.50 kB` (`448.26 kB` gzip)
- **Performance & Hardware Gates (`PreferencesContext.jsx`, `webgl.js`):**
  - Disables heavy 3D automatically when `viewport < 768px` (landing hero), `navigator.hardwareConcurrency <= 4`, `navigator.deviceMemory <= 4`, WebGL is unavailable, or `Reduce Effects` / `prefers-reduced-motion` is enabled.
  - Caps `devicePixelRatio` at `1.5` and pauses R3F/animation loops when off-screen (`IntersectionObserver`) or tab-hidden (`visibilitychange`).
- **Offline-First PWA (`vite.config.js`, `OfflineContext.jsx`, `OfflineBanner.jsx`):**
  - Generates `dist/sw.js` and `dist/manifest.webmanifest` (`theme_color: #174D35`, `display: standalone`).
  - Workbox caches app shell + `/api/prices`, `/api/mandis`, `/api/crops` GET responses via `StaleWhileRevalidate`.
  - Offline banner displays last sync timestamp (`apg_last_sync_at`) and disables write actions (no silent queued writes).

---

## 7. Verification Results & Limitations

- **Backend Automated Test Suite (`backend/tests/test_api.py`):** **10/10 passed** (`Ran 10 tests in 27.145s - OK`):
  1. `test_01_health_and_swagger`
  2. `test_02_role_separation_and_security`
  3. `test_03_farmer_overview_and_nearby_mandis`
  4. `test_04_profit_calculation_exact_formula`
  5. `test_05_ml_prediction_and_glut_detection`
  6. `test_06_csv_import_and_alert_dedup`
  7. `test_07_advisor_math_thresholds_fallback_and_leakage`
  8. `test_08_weather_service_cache_and_failure_fallback`
  9. `test_09_fair_price_meter_and_reference_prices`
  10. `test_10_shared_transport_privacy_and_split_cost`
- **Voice Intent Parser Check (Node ESM):** 7/7 English & Tamil phrases parsed accurately.
- **Security Scan:** `0` matches for server-side secret keys across `frontend/dist/assets/*.js`.
- **Running Locally:**
  - Frontend: `http://127.0.0.1:5173`
  - Backend: `http://127.0.0.1:8000`
  - Swagger UI: `http://127.0.0.1:8000/docs`
- **Known Limitations:**
  - Automated Chrome DevTools walkthrough and Lighthouse CLI mobile audit could not execute in this environment because Chrome remote debugging (`DevToolsActivePort`) and `lighthouse` CLI were not active.
  - Official live `data.gov.in` AGMARKNET sync and Firebase mobile push require server-side API keys (`DATA_GOV_IN_API_KEY`, `FCM_SERVER_KEY`); without them, the app runs on verified CSV imports, labeled Coimbatore demo data, and in-app notifications.
