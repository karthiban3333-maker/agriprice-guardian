# AgriPrice Guardian — AI-Powered Local Market Intelligence & Farmer Profit Protection Platform

**AgriPrice Guardian (v2 Upgrade)** turns raw agricultural market records into actionable decisions: telling farmers **where and when to sell**, factoring in transportation, storage, crop spoilage, weather risk, and market oversupply — with a lightweight 3D experience, Tamil voice assistant, and offline-first PWA support.

---

## Technology Stack
- **Frontend**: React 18, Vite 6, JavaScript, Tailwind CSS (with CSS-variable Dark Mode), React Router, Axios, Recharts, Leaflet / React Leaflet, MapLibre GL + deck.gl (lazy 3D Price Map), Three.js / `@react-three/fiber` + `@react-three/drei` (lazy low-poly 3D Hero & 3D Bar Chart), Framer Motion, Lucide React, `vite-plugin-pwa`
- **Backend**: Python, FastAPI, SQLAlchemy, Pydantic, Pandas, NumPy, HTTPX (Open-Meteo weather integration)
- **Database**: Supabase PostgreSQL schema + Row Level Security (`database/schema.sql`), with out-of-the-box local SQLite persistence for immediate hackathon demo
- **AI / ML**: Scikit-learn (`RandomForestRegressor` with strictly past lag features & chronological split + 7-Day Moving Average baseline fallback), Z-score anomaly detection, deterministic Sell-or-Hold net-return optimizer
- **Deployment Ready**: `frontend/vercel.json` (Vercel) & FastAPI/Uvicorn config (Render)

---

## v2 Innovation Features
1. **Sell-or-Hold Advisor** (`POST /api/advisor/recommend`): Deterministic recommendation (`SELL NOW` vs `HOLD N DAYS`) combining latest verified prices, forecast trajectories, Haversine transport deductions, storage cost, admin-editable `crop_shelf_life` spoilage assumptions, and weather risk penalties.
2. **Weather-Aware Risk** (`GET /api/weather/mandi/{id}`): Uses the free **Open-Meteo** API (no key required) with a 3-hour DB + memory cache and graceful `"Weather data unavailable"` fallback.
3. **Tamil & English Voice Assistant**: Floating bottom-sheet assistant using browser `SpeechRecognition` (`ta-IN`, `en-IN`) + `speechSynthesis` with deterministic intent parsing (`today tomato price`, `இன்று தக்காளி விலை`, `எங்கே விற்றால் லாபம்`, `sell or hold`, `open alerts`). Falls back to text input in unsupported browsers (e.g., Firefox).
4. **3D Price Map Showpiece**: Lazy-loaded MapLibre + deck.gl (`ColumnLayer` + `ScatterplotLayer`) 3D price map with pitch/bearing controls, fly-to focus, color + text rank labels, and instant toggle back to 2D Leaflet.
5. **3D Landing Hero & 3D Comparison Chart**: Lazy-loaded procedural low-poly Three.js/R3F terrain & crop primitives with static SVG fallback, plus rotatable 3D bar chart on Price Comparison.
6. **Premium Motion, Dark Mode & Performance Budget**: `framer-motion` transitions, pointer 3D tilt (disabled on touch/reduced motion), skeleton loaders, CSS-variable Dark Mode, and a **Reduce Effects** setting honoring `prefers-reduced-motion`, `hardwareConcurrency <= 4`, `deviceMemory <= 4`, and WebGL detection.
7. **Offline-First PWA**: `vite-plugin-pwa` manifest & Workbox `StaleWhileRevalidate` caching for prices/mandis/crops, offline stale-data banner with timestamp, disabled writes while offline, and Add-to-Home-Screen install banner.
8. **Fair Price Meter**: Compares latest modal price vs 30-day DB average (`Above / Near / Below recent average`) plus admin-entered `reference_prices` with source citations.
9. **Shared Transport Group Sell (Coordination Only)**: District-scoped shared truck pools splitting estimated transport cost per quintal while hiding phone numbers and emails.
10. **Guest Mode & Phone OTP / 4-Digit PIN Auth**: Instant `"Try without login"` (`POST /api/auth/guest`), Phone OTP (`SMSProvider` console + Fast2SMS/MSG91 adapters + `DEMO_OTP`), 4-digit PIN lock after 5 bad attempts, and in-place Guest -> Registered account upgrade.
11. **Two-Way Mandi Dealer Marketplace**: Verified Mandi Dealers (`DealerProfile` pending Admin approval) post daily `BuyBid` quotes (stored per quintal with `₹/kg` helper and auto end-of-day expiry). Farmers enter `FarmerStock` first (no unfiltered dealer social feed) and see ranked **Best Buyers** sorted by `NET RETURN = (Offer × Qty) − Transport − Spoilage`, with mutual-interest phone/WhatsApp reveal only after `accepted`.
12. **PWA PNG Icons, WhatsApp Share & Printable QR Poster**: `192x192` & `512x512` PNG app icons, WhatsApp share button, and `/qr` printable poster page.

---

## Quick Start

### 1. Backend Start Command
```bash
cd agriprice-guardian/backend
.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
```
- API Base URL: `http://127.0.0.1:8000`
- Swagger Documentation: `http://127.0.0.1:8000/docs`

### 2. Frontend Start Command
```bash
cd agriprice-guardian/frontend
npm run dev
```
- Frontend App URL: `http://127.0.0.1:5173`

---

## Test Accounts (Pre-Seeded Pilot)
| Role | Credentials | Portal URL |
| :--- | :--- | :--- |
| **Farmer (Phone + PIN)** | Phone: `9876543210` / PIN: `1234` (or `farmer@agriprice.in`) | `/login` → `/farmer` |
| **Mandi Dealer (Approved Demo)** | Phone: `9876500001` / PIN: `1234` | `/dealer/login` → `/dealer` |
| **Administrator (Email + Password)** | `admin@agriprice.in` / `Admin@2026!` | `/admin/login` → `/admin` |

---

## Environment Variables
### Backend (`backend/.env`)
See `backend/.env.example`:
- `DATABASE_URL` — Defaults to `sqlite:///./agriprice_guardian.db`; set to Supabase PostgreSQL URI in production.
- `SECRET_KEY` — JWT signing secret (`30d` sessions for farmers/dealers, `24h` for admin).
- `SMS_PROVIDER`, `DEMO_OTP`, `FAST2SMS_API_KEY`, `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` — Phone OTP delivery settings (`console` logs to server stdout only and never reaches phones; `DEMO_OTP=123456` enables hackathon demo OTP mode returning `demo_mode=true`; `fast2sms` and `msg91` dispatch real SMS with HTTP 502 fallback without consuming rate limit if delivery fails).
- `SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` — Optional Supabase production integration (server-side only).
- `DATA_GOV_IN_API_KEY` — Optional official AGMARKNET API key (server-side only).
- `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `FCM_SERVER_KEY` — Firebase project (`agri-c33a1`) & optional Cloud Messaging / Firestore bridge.

### Frontend (`frontend/.env` - public-safe only)
- `VITE_API_URL` — Backend URL for deployed builds (e.g. Render URL `https://agriprice-guardian-api.onrender.com`; optional in dev as Vite proxies `/api`).
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID` (`agri-c33a1`), `VITE_FIREBASE_AUTH_DOMAIN`, etc. — Public Firebase client config (`frontend/src/services/firebase.js`).

---

## Firebase Hosting & Backend Deployment
- **Frontend (Firebase Hosting)**: `firebase.json` + `.firebaserc` target project `agri-c33a1` (`https://agri-c33a1.web.app`).
  ```bash
  cd frontend && npm run build
  cd .. && firebase deploy --only hosting --project agri-c33a1
  ```
- **Backend (Render / Docker + Firebase CORS & FCM)**: Deploy `backend/` using `render.yaml` or `backend/Dockerfile` (`CORS_ORIGINS` already allows `https://agri-c33a1.web.app` and `https://agri-c33a1.firebaseapp.com`). Set `VITE_API_URL` before building `frontend/dist` to connect the Firebase-hosted frontend directly to the deployed FastAPI service.

### Firebase Phone Auth & Test Numbers
1. In Firebase Console (`agri-c33a1`) → **Authentication → Sign-in method → Phone**, enable **Phone** sign-in.
2. Under **Authentication → Settings → Authorized domains**, ensure `agri-c33a1.web.app`, `agri-c33a1.firebaseapp.com`, and `localhost` are listed so reCAPTCHA works in production and local testing.
3. Add **Phone numbers for testing** in Firebase Console so test OTPs work without SMS billing:
   - `+91 9876543210` → Verification code `123456`
   - `+91 9876500001` → Verification code `654321`
   - `+91 9999988888` → Verification code `112233`
4. New farmer signups use Firebase Phone Auth (`RecaptchaVerifier` + `+91XXXXXXXXXX`) exchanged via `POST /api/auth/firebase-phone` (`firebase-admin`) for a 30-day JWT; existing accounts can also sign in with their 4-digit PIN.

### Persistent Crop Photo Storage (Render Note)
Render's free instance filesystem is ephemeral (wiped on restart/deploy). Configure one of these persistent object storage backends in Render Environment Variables so farmer crop photos persist across restarts:
- **Option A (Supabase Storage)**: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` (private bucket e.g. `stock-photos`)
- **Option B (Firebase Cloud Storage)**: `FIREBASE_SERVICE_ACCOUNT_JSON`, `FIREBASE_STORAGE_BUCKET` (e.g. `agri-c33a1.firebasestorage.app`)
- **Local Dev Fallback**: Stores files in `PHOTO_STORAGE_DIR` (`./private_uploads/stock_photos`), never exposed as public static files (`GET /api/stock/{id}/photo` requires owner, admin, or linked dealer auth).

### AI, Forecasting & Voice Architecture
See [docs/AI_VOICE_OVERVIEW.pdf](docs/AI_VOICE_OVERVIEW.pdf) for the full 3-page summary distinguishing ML (`RandomForestRegressor` with strictly past lag features and chronological validation + 7-day Moving Average fallback) from deterministic rule-based engines (Z-score glut detection, Sell-or-Hold net-return advisor, Open-Meteo 3-hour cached weather risk, Fair Price Meter, per-grade buyer matching with qualitative accuracy labels, and browser `ta-IN`/`en-IN` voice parsing).

---

## Known Limitations & Privacy Notes
1. **Official Government Feed**: Live `data.gov.in` AGMARKNET sync requires `DATA_GOV_IN_API_KEY` in `backend/.env`; without it, the platform uses CSV imports and clearly labeled `Synthetic Demo Data (Coimbatore Pilot)`.
2. **Weather**: Open-Meteo is free and requires no key, but external network failures degrade gracefully to `"Weather data unavailable"`.
3. **Browser Voice Assistant**: Browser `SpeechRecognition` (Chrome/Edge) may transmit microphone audio to the browser vendor's speech recognition service; unsupported browsers (e.g., Firefox) hide the mic and provide text input + example chips.
4. **Database Mode**: Local preview runs against SQLite (`agriprice_guardian.db`) using the 13-table schema; switching to Supabase PostgreSQL + RLS requires running `database/schema.sql` in Supabase and setting `DATABASE_URL`.
5. **No Automatic Deployment**: All deployment files (`frontend/vercel.json`) are prepared, with zero automatic publishing.
