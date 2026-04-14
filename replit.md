# Jetty Production Control System

A 3-tier industrial production monitoring system running in Replit.

## Architecture

```
Oracle DB (raw source)
    ↓  POST /api/sync
Node.js/Express Backend (port 8080)
    ↓  Mongoose
MongoDB Atlas (jetty_db)
    ↓  /api/ai/* routes
Python FastAPI AI Service (port 8000)
    ↑
React/Vite Frontend (port from $PORT env, external :80)
```

## Services

| Service | Directory | Port | Workflow |
|---------|-----------|------|----------|
| React Frontend | `artifacts/jetty-frontend/` | `$PORT` (external 80) | `artifacts/jetty-frontend: web` |
| Node.js Backend | `artifacts/api-server/` | 8080 | `artifacts/api-server: API Server` |
| Python AI Service | `artifacts/ai-service/` | 8000 | `artifacts/ai-service: AI Service` |

## Backend (`artifacts/api-server/`)

- **Entry point**: `src/server.js`
- **App config**: `src/app.js` — registers all routes
- **Database**: `src/config/db.js` — MongoDB Atlas via `MONGODB_URI` secret
- **Oracle**: `src/config/oracle.js` — Oracle sync via `ORACLE_USER`, `ORACLE_PASSWORD`, `ORACLE_CONNECT_STRING`
- **Auth**: JWT in `src/middleware/auth.js`, `requireAuth` guards writes; default `admin/admin123` via `ADMIN_USER`/`ADMIN_PASS` env vars
- **Routes**: `src/routes/` — auth, dashboard, production, kpi, alerts, forecast, settings, items, import, ai, sync
- **Models**: `src/models/` — ProductionDaily, KpiDaily, Alert, Forecast, Settings, Item, ProductionRaw
- **Scripts**: `scripts/` — standalone import/aggregate scripts (run separately, not via server)
- **Note**: No `.env` file — all env vars come from Replit secrets/env vars; dotenv removed

## Frontend (`artifacts/jetty-frontend/`)

- **Entry**: `src/main.tsx` → `src/App.jsx`
- **Auth**: `src/auth/AuthProvider.jsx` — JWT stored in `localStorage` as `jetty-token`
- **i18n**: `src/i18n/` — French/English
- **API**: `src/api/client.js` — axios client; Vite proxies `/api/*` → `http://localhost:8080`
- **Pages**: Login, Dashboard, Production, KPI, Forecast, Settings
- **Key deps**: React 18, react-router-dom 6, axios, Tailwind CSS 4, lucide-react, recharts, react-day-picker

## AI Service (`artifacts/ai-service/`)

- **Entry**: `main.py` — FastAPI app on port 8000
- **Routes**: `routes/health.py`, `routes/predict.py`, `routes/train.py`
- **Model**: `models/forecaster.py` — XGBoost-based forecasting
- **Note**: AI service reads data only via the backend (backend fetches from MongoDB and POSTs to FastAPI)

## Environment Variables / Secrets

| Name | Type | Purpose |
|------|------|---------|
| `MONGODB_URI` | Secret | MongoDB Atlas connection string |
| `JWT_SECRET` | Secret | JWT signing secret |
| `ORACLE_PASSWORD` | Secret | Oracle DB password |
| `SESSION_SECRET` | Secret | Session secret |
| `ORACLE_USER` | Env var | Oracle username |
| `ORACLE_CONNECT_STRING` | Env var | Oracle connect string (host:port/service) |
| `ORACLE_TABLE` | Env var | Oracle source table name |
| `AI_SERVICE_URL` | Env var | AI service URL (http://localhost:8000) |
| `ADMIN_USER` | Env var | Default admin username |
| `ADMIN_PASS` | Env var | Default admin password |

## Key Notes

- Oracle sync is optional — backend degrades gracefully if Oracle unavailable
- Python 3.11 is installed; AI service packages installed globally via pip
- oracledb uses thin mode (no Oracle Instant Client required)
- Frontend uses Tailwind CSS 4 (`@import "tailwindcss"`) — compatible with Jetty's utility classes
- React Router v6 future-flag warnings in browser console are harmless
