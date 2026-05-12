
# JETTY Production Control System

A full-stack industrial production monitoring platform with real-time KPIs, AI-powered forecasting, and automated alerts.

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
| Node.js | 18+ | https://nodejs.org |
| npm | 9+ | Comes with Node |
| Python | 3.11+ | https://python.org |
| MongoDB | Atlas or local | Connection string required |
| Oracle | Optional | Thin mode — no client libs needed |

---

## Installation

### 1 — Clone the repository

```bash
git clone <repo-url>
cd jetty-production-control
```

### 2 — Install all dependencies

```bash
# Option A — one command (installs backend + frontend)
npm run install:all

# Option B — manually
npm install                          # backend (root)
cd frontend && npm install && cd ..  # frontend

# AI service (Python)
cd ai-service && pip install -r requirements.txt && cd ..
```

---

## Environment Variables

Copy the template and fill in your values:

```bash
cp .env.example .env
```

**Required:**

| Variable | Description | Example |
|----------|-------------|---------|
| `MONGODB_URI` | MongoDB connection string | `mongodb+srv://user:pass@cluster.mongodb.net/jetty_db` |
| `JWT_SECRET` | 64-char random string | `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"` |
| `ADMIN_USER` | Admin login username | `admin` |
| `ADMIN_PASS` | Admin login password | `admin123` |

**For password reset:**

| Variable | Description |
|----------|-------------|
| `ADMIN_EMAIL` | Admin email address (must match what you enter in the forgot-password form) |
| `FRONTEND_URL` | Frontend base URL for reset links (e.g. `http://localhost:3000`) |

**Optional — Oracle:**

| Variable | Description |
|----------|-------------|
| `ORACLE_USER` | Oracle DB username |
| `ORACLE_PASSWORD` | Oracle DB password |
| `ORACLE_CONNECT_STRING` | `host:port/service` e.g. `192.168.1.10:1521/ORCL` |
| `ORACLE_TABLE` | Production table name e.g. `PRODUCTION_DATA` |

**Optional — SMTP (for real password-reset emails):**

| Variable | Description |
|----------|-------------|
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | Port (587 for STARTTLS, 465 for SSL) |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password |
| `SMTP_FROM` | Sender address |

> If SMTP is not configured, the reset link is returned directly in the API response (dev mode) so you can test the full flow locally.

---

## Running the Project

Open **three terminals** in the project root:

### Terminal 1 — Backend API

```bash
npm run dev:backend
# or: node server/server.js
```

→ http://localhost:8080

### Terminal 2 — Frontend

```bash
npm run dev:frontend
# or: cd frontend && npm run dev
```

→ http://localhost:3000 — **open this in your browser**

### Terminal 3 — AI Service *(optional)*

```bash
npm run dev:ai
# or: cd ai-service && python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

→ http://localhost:8000

> The dashboard and all pages work without the AI service. Only the Forecast page requires it.

---

## Port Reference

| Port | Service |
|------|---------|
| `3000` | Frontend (Vite dev server) |
| `8080` | Backend API (Express) |
| `8000` | AI Service (FastAPI) |

The Vite dev server proxies all `/api/*` requests to the backend automatically — no CORS configuration needed during development.

---

## First Login

Default credentials (set via `ADMIN_USER` / `ADMIN_PASS` in `.env`):

- **Username:** `admin`
- **Password:** `admin123`

The admin user is created automatically in MongoDB on the first successful login.

---

## Forgot Password — Development Mode

When no SMTP server is configured, the reset link is shown directly in the browser after submitting the form.

**Setup:**
1. Set `ADMIN_EMAIL` in `.env` to your admin email
2. Set `FRONTEND_URL=http://localhost:3000` in `.env`
3. After first login, register the email via the API:

```bash
# Step 1 — Login and capture token
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' \
  | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>console.log(JSON.parse(d).token))")

# Step 2 — Set the admin email
curl -s -X POST http://localhost:8080/api/auth/update-email \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"email":"admin@your-company.com"}'
```

4. Go to http://localhost:3000/forgot-password, enter the same email
5. The reset link appears on screen (valid for 5 minutes)

---

## Features

| Feature | Description |
|---------|-------------|
| **Dashboard** | Real-time KPIs, 30-day production chart, forecast widget, alerts |
| **Production** | Full CRUD table for daily production records |
| **KPIs** | OEE, availability, performance, quality trends |
| **Forecast** | XGBoost next-day predictions with confidence intervals |
| **Admin Parameters** | CRUD for system parameters (2 values, unit, category) |
| **Auto-Refresh** | Silent 5-minute background refresh on all data pages |
| **Multilingual** | French / English / Chinese (toggle in sidebar) |
| **Dark Mode** | Toggle in sidebar |

---

## API Reference

All endpoints are prefixed with `/api`.

### Authentication

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/auth/login` | — | Login → JWT token |
| GET | `/auth/me` | Bearer | Validate token |
| POST | `/auth/forgot-password` | — | Request reset link |
| GET | `/auth/reset-password/:token` | — | Check token validity |
| POST | `/auth/reset-password/:token` | — | Set new password |
| POST | `/auth/update-email` | Bearer | Update admin email |

### Admin Parameters

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/parameters` | Bearer | List all parameters |
| POST | `/parameters` | Bearer | Create parameter |
| PUT | `/parameters/:id` | Bearer | Update parameter |
| DELETE | `/parameters/:id` | Bearer | Delete parameter |

### Data

| Method | Path | Description |
|--------|------|-------------|
| GET | `/dashboard` | Dashboard KPIs + series |
| GET | `/production` | Production records |
| GET | `/kpis` | KPI aggregates |
| GET | `/forecast` | Forecast data |
| GET | `/health` | Health check |
| POST | `/import-from-oracle` | Oracle → MongoDB sync |
| POST | `/import-from-oracle?demo=true` | Simulated sync (no Oracle needed) |

---

## Demo Pipeline

Test the Oracle → Backend → MongoDB → AI flow without needing a real Oracle connection:

```bash
curl -X POST http://localhost:8080/api/import-from-oracle?demo=true
```

Uses synthetic data to run the full pipeline.

---

## Data Import Scripts

```bash
node scripts/import_production_excel.js    # Excel → MongoDB
node scripts/import_production_raw.js      # Raw CSV → MongoDB
node scripts/aggregate_production_daily.js # Rebuild daily aggregates
```

---

## VS Code Setup

Open the project folder in VS Code — the `.vscode/` config is included:

- **Recommended extensions** are listed in `.vscode/extensions.json` — accept the prompt to install them
- **Backend debugger** is pre-configured (open `server/server.js` → press F5)
- **Tailwind CSS** IntelliSense auto-completes class names

---

## Project Structure

```
jetty-production-control/
├── server/
│   └── server.js              Entry point — loads .env, connects DB, starts Express
├── backend/
│   ├── app.js                 Express app and route registration
│   ├── config/
│   │   ├── db.js              MongoDB connection (Mongoose)
│   │   └── oracle.js          Oracle connection pool (thin mode)
│   ├── middlewares/
│   │   ├── auth.js            requireAuth JWT middleware
│   │   └── errorHandler.js    404 / 500 handlers
│   ├── models/                Mongoose schemas
│   │   ├── AdminUser.js       Admin account (bcrypt password)
│   │   ├── Parameter.js       Admin parameters
│   │   ├── PasswordResetToken.js  5-min expiring reset tokens
│   │   └── ...
│   └── routes/                Express routers
│       ├── auth.js            Login, forgot/reset password
│       ├── parameters.js      Admin parameters CRUD
│       ├── dashboard.js       Dashboard data
│       ├── production.js      Production CRUD
│       ├── kpis.js            KPI aggregates
│       └── ...
├── frontend/
│   ├── src/
│   │   ├── App.jsx            Router + providers
│   │   ├── pages/             Route-level components
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Production.jsx
│   │   │   ├── Kpis.jsx
│   │   │   ├── Forecast.jsx
│   │   │   ├── ParametersPage.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── ForgotPassword.jsx
│   │   │   └── ResetPassword.jsx
│   │   ├── components/        Reusable UI
│   │   │   ├── RefreshIndicator.jsx   Countdown + manual refresh
│   │   │   ├── FilterBar.jsx
│   │   │   ├── StatusBar.jsx          Auto-refresh badge
│   │   │   └── ...
│   │   ├── hooks/
│   │   │   └── useAutoRefresh.js      5-min silent refresh hook
│   │   ├── api/client.js      Axios instance + API helpers
│   │   ├── auth/AuthProvider.jsx
│   │   └── i18n/translations.js   FR / EN / ZH
│   ├── vite.config.ts         Vite + /api proxy to :8080
│   └── package.json
├── ai-service/
│   ├── main.py                FastAPI app
│   ├── routes/                predict, train, analyze, health
│   ├── models/                XGBoost forecaster + classifier
│   └── requirements.txt
├── scripts/                   Data import utilities (Node.js)
├── .env.example               Environment variable template
├── .vscode/                   VS Code recommended config
└── README.md
```
