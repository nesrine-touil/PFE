# JETTY — Production Control System

A 3-tier industrial production monitoring system.

```
Oracle DB  ──────────────►  Node.js Backend  ──────────────►  MongoDB Atlas
(raw data)   POST /api/        (cleans data)     Mongoose        (cleaned data)
             import-from-oracle                                       │
                                                                      ▼
React Frontend  ◄────────────  Express API  ◄────────────  Python AI Service
(port 3000)      /api proxy      (port 8080)   GET /analyze    (port 8000)
```

---

## Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| Node.js | 20+ | https://nodejs.org |
| Python | 3.11+ | https://python.org |
| MongoDB | Atlas or local | Connection string required |
| Oracle Client | Optional | Thin mode works without client libs |

---

## Project Structure

```
jetty-production-control/
├── backend/                  # Express app — routes, models, config, middlewares
│   ├── app.js                # Express setup and route registration
│   ├── config/
│   │   ├── db.js             # MongoDB connection (Mongoose)
│   │   └── oracle.js         # Oracle connection pool (thin mode)
│   ├── middlewares/
│   │   ├── auth.js           # JWT authentication middleware
│   │   └── errorHandler.js
│   ├── models/               # Mongoose models (ProductionRaw, ProductionDaily, …)
│   ├── routes/               # Express routers (auth, import, dashboard, KPIs, …)
│   └── services/
│       └── oracleSync.js     # Oracle → MongoDB sync helper
│
├── server/
│   └── server.js             # Entry point — starts Express on port 8080
│
├── frontend/                 # React + Vite SPA (port 3000)
│   ├── src/
│   │   ├── api/              # Axios API client
│   │   ├── components/       # Reusable UI components
│   │   ├── pages/            # Route-level page components
│   │   └── hooks/
│   ├── index.html
│   └── vite.config.ts        # Vite config (proxies /api → backend:8080)
│
├── ai-service/               # Python FastAPI + XGBoost (port 8000)
│   ├── main.py               # FastAPI app entry point
│   ├── routes/
│   │   ├── analyze.py        # GET /analyze — reads MongoDB, returns summary
│   │   ├── train.py          # POST /train — trains XGBoost model
│   │   ├── predict.py        # POST /predict — inference
│   │   └── health.py         # GET /health
│   ├── models/               # ML model classes (forecaster, classifier)
│   └── requirements.txt
│
├── scripts/                  # Standalone data-import scripts (Node.js)
│   ├── import_production_raw.js
│   ├── import_production_excel.js
│   ├── import_oee_excel.js
│   ├── import_tableau_unique.js
│   ├── import_monthly_summary.js
│   └── aggregate_production_daily.js
│
├── attached_assets/          # Uploaded data files (Excel, CSV, …)
├── main.py                   # Project info / quick-start helper
├── package.json              # Root Node.js dependencies (backend)
├── .env.example              # Environment variable template
└── README.md
```

---

## Quick Start

### 1 — Environment variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

| Variable | Description |
|----------|-------------|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Random string for signing JWTs |
| `ADMIN_USER` | Default admin login username |
| `ADMIN_PASS` | Default admin login password |
| `ORACLE_USER` | Oracle DB username |
| `ORACLE_PASSWORD` | Oracle DB password |
| `ORACLE_CONNECT_STRING` | `host:port/service` e.g. `192.168.1.10:1521/ORCL` |
| `ORACLE_TABLE` | Production table name e.g. `PRODUCTION_DATA` |

### 2 — Install dependencies

```bash
# Backend (Node.js)
npm install

# Frontend (React)
cd frontend && npm install && cd ..

# AI service (Python)
cd ai-service && pip install -r requirements.txt && cd ..
```

### 3 — Start services (three terminals)

```bash
# Terminal 1 — Backend API (port 8080)
node server/server.js

# Terminal 2 — Frontend dev server (port 3000)
cd frontend && npm run dev

# Terminal 3 — AI service (port 8000)
cd ai-service && uvicorn main:app --host 0.0.0.0 --port 8000
```

Open http://localhost:3000 and log in with your `ADMIN_USER` / `ADMIN_PASS` credentials.

---

## Demo Pipeline

Test the full Oracle → Backend → MongoDB → AI flow without needing a real Oracle connection:

```bash
curl -X POST http://localhost:8080/api/import-from-oracle?demo=true
```

This uses 20 rows of synthetic Oracle data, cleans them, saves to MongoDB, and calls the AI service to confirm the analysis is available.

---

## All API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth/login` | Login → returns JWT token |
| `GET` | `/api/health` | Backend health check |
| `POST` | `/api/import-from-oracle` | Full Oracle → MongoDB pipeline |
| `POST` | `/api/import-from-oracle?demo=true` | Simulated pipeline (no Oracle needed) |
| `GET` | `/api/dashboard` | Dashboard summary data |
| `GET` | `/api/production` | Daily production records |
| `GET` | `/api/kpis` | KPI data |
| `GET` | `/api/forecast` | Forecast data |
| `GET` | `http://localhost:8000/health` | AI service health check |
| `GET` | `http://localhost:8000/analyze` | Read MongoDB, return summary |
| `POST` | `http://localhost:8000/train` | Train XGBoost forecast model |

---

## Architecture Notes

- **Authentication**: JWT tokens, stored as `jetty-token` in localStorage. Admin credentials set via `ADMIN_USER` / `ADMIN_PASS` env vars. Tokens expire after 8 hours.
- **Oracle**: Thin mode — no Oracle Instant Client required. The backend gracefully degrades if Oracle is unreachable.
- **MongoDB**: Uses `jetty_db` database, `cleaned_data` collection (one document per import batch).
- **AI service**: Reads `cleaned_data` from MongoDB directly via `pymongo`. XGBoost training uses the cleaned records.
- **CORS**: Backend allows requests from `localhost:3000` and `localhost:5173`.
