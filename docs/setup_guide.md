# AgriPrice Guardian — Setup & Deployment Guide

## 1. Local Development Setup (Zero External Keys Required)

### Backend (FastAPI + SQLite Demo DB)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/Mac: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
On startup, the backend creates all 10 tables and seeds Coimbatore pilot data (`admin@agriprice.in`, `farmer@agriprice.in`, 4 crops, 8 verified TN mandis, 45 days of synthetic demo price history, alerts, and notifications).

### Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://127.0.0.1:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

## 2. Connecting Supabase PostgreSQL + Auth (Production)
1. Create a Supabase project.
2. Run `database/schema.sql` in the Supabase SQL Editor to create all tables, constraints, indexes, and Row Level Security (RLS) policies.
3. Optionally run `database/seed.sql` for pilot crops and mandis.
4. Set backend `.env`:
   - `DATABASE_URL=postgresql+psycopg://postgres:<password>@db.<project>.supabase.co:5432/postgres`
   - `SUPABASE_URL=https://<project>.supabase.co`
   - `SUPABASE_JWT_SECRET=<your-jwt-secret>`
   - `SUPABASE_SERVICE_ROLE_KEY=<server-only-key>` (never place in `frontend/`)

## 3. Optional Integrations & Browser Notes
- **Official data.gov.in AGMARKNET API**: Set `DATA_GOV_IN_API_KEY` in `backend/.env`.
- **Firebase Cloud Messaging (Push)**: Set `FCM_SERVER_KEY` in `backend/.env`. In-app notifications work without push keys.
- **Open-Meteo Weather Risk**: Uses free Open-Meteo API without an API key; responses are cached for 3 hours.
- **Tamil & English Voice Assistant**: Uses the browser's Web Speech API (`SpeechRecognition` / `speechSynthesis`). Note that browser speech recognition (`SpeechRecognition` in Chrome/Edge) may stream microphone audio to the browser vendor's speech service; unsupported browsers fall back to text input automatically.

## 4. Deployment Preparation (Do Not Auto-Deploy)
- **Frontend (Vercel)**: Set root directory to `frontend`, build command `npm run build`, output directory `dist`, and environment variable `VITE_API_URL=https://<your-render-backend-url>`. `frontend/vercel.json` handles SPA routing.
- **Backend (Render)**: Set root directory to `backend`, build command `pip install -r requirements.txt`, start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
