# AgriPrice Guardian — AI-Powered Local Market Intelligence & Farmer Profit Protection Platform

**AgriPrice Guardian** helps smallholder farmers make data-backed selling decisions rather than simply viewing raw price tables. Built for a Coimbatore & Tamil Nadu agricultural pilot (Tomato, Onion, Banana, Paddy), it combines net-return mandi ranking, interactive geospatial discovery, Random Forest time-series price forecasting, Z-score market glut detection, deduplicated price alerts, and an audited administrator data pipeline.

---

## Technology Stack
- **Frontend**: React 18, Vite, JavaScript, Tailwind CSS, React Router, Axios, Recharts, React Leaflet + OpenStreetMap, Lucide React
- **Backend**: Python, FastAPI, SQLAlchemy, Pydantic, Pandas, NumPy
- **Database**: Supabase PostgreSQL schema + Row Level Security (`database/schema.sql`), with out-of-the-box local SQLite persistence for immediate hackathon demo
- **AI / ML**: Scikit-learn (`RandomForestRegressor` with chronological lag features + Moving Average baseline fallback), Z-score anomaly detection
- **Deployment Ready**: `frontend/vercel.json` (Vercel) & FastAPI/Uvicorn config (Render)

---

## Project Structure
```
agriprice-guardian/
  frontend/
    src/
      components/
      pages/ (public/, auth/, farmer/, admin/)
      services/
      context/
      layouts/
      utils/
  backend/
    app/ (routes/, models/, schemas/, services/, core/, main.py, database.py)
    ml/ (train_model.py, predict.py, anomaly_detection.py)
    requirements.txt
  database/
    schema.sql
    seed.sql
  datasets/
    sample_mandi_prices.csv
  docs/
    architecture.md
    api_documentation.md
    setup_guide.md
```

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
| Role | Email | Password | Portal URL |
| :--- | :--- | :--- | :--- |
| **Farmer** | `farmer@agriprice.in` | `Farmer@2026!` | `/login` → `/farmer` |
| **Farmer (Tamil UI)** | `lakshmi@agriprice.in` | `Farmer@2026!` | `/login` → `/farmer` |
| **Administrator** | `admin@agriprice.in` | `Admin@2026!` | `/admin/login` → `/admin` |

---

## Environment Variables (`backend/.env`)
See `backend/.env.example`:
- `DATABASE_URL` — Defaults to `sqlite:///./agriprice_guardian.db`; set to Supabase PostgreSQL URI in production.
- `SECRET_KEY` — JWT signing secret.
- `SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` — Optional Supabase production integration (server-side only).
- `DATA_GOV_IN_API_KEY` — Optional official AGMARKNET API key (server-side only).
- `FCM_SERVER_KEY` — Optional Firebase Cloud Messaging key.

---

## Key Features & Integrity Guarantees
- **Transparent Data Labeling**: Pilot prices are clearly labeled `Synthetic Demo Data (Coimbatore Pilot)` and never misrepresented as live government exchange feeds.
- **No Fabricated Road Routing**: Uses straight-line Haversine distance (`km`) with explicit labeling rather than fake traffic/road estimates.
- **Role-Based Security**: Separate Farmer & Admin login flows, backend JWT + role guards (`403 Forbidden` on cross-role API calls), PBKDF2-SHA256 hashed passwords, and Supabase RLS policies.
- **CSV Import Pipeline**: Sample file at `datasets/sample_mandi_prices.csv` demonstrates valid imports, commodity/mandi matching, duplicate prevention, outlier verification flagging (`Pending Review`), and row-level rejection reporting.

---

## Known Limitations & External Credentials
1. **Official Government Feed**: Live `data.gov.in` AGMARKNET sync requires `DATA_GOV_IN_API_KEY` in `backend/.env`; without it, the platform uses verified CSV imports and the labeled 45-day Coimbatore pilot dataset.
2. **Database Mode**: Local preview runs against SQLite (`agriprice_guardian.db`) using the exact 10-table schema; switching to Supabase PostgreSQL + RLS requires running `database/schema.sql` in Supabase and setting `DATABASE_URL`.
3. **Push Notifications**: Browser/in-app notifications are fully active; mobile push via Firebase Cloud Messaging requires `FCM_SERVER_KEY` and client Firebase config.
