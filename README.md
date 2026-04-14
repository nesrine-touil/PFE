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
| pnpm | 9+ | `npm install -g pnpm` |
| Python | 3.11+ | https://python.org |
| MongoDB | Atlas or local | Connection string required |
| Oracle Client | Optional | Thin mode works without client libs |

---

## Project Structure

```
artifacts/
├── api-server/        ← Node.js + Express backend (port 8080)
│   ├── src/
│   │   ├── routes/    ← API endpoints
│   │   ├── models/    ← MongoDB models (Mongoose)
│   │   ├── config/    ← DB + Oracle connection
│   │   ├── middlewares/
│   │   └── server.js  ← Entry point
│   └── scripts/       ← Data import/export scripts
├── jetty-frontend/    ← React + Vite frontend (port 3000)
│   └── src/
│       ├── pages/     ← Dashboard, Production, KPIs, Forecast, Settings
│       ├── components/
│       ├── auth/      ← JWT authentication
│       └── i18n/      ← French / English
└── ai-service/        ← Python FastAPI + XGBoost (port 8000)
    ├── routes/
    │   ├── analyze.py ← GET /analyze — reads from MongoDB
    │   ├── train.py   ← POST /train  — trains forecast model
    │   └── predict.py ← POST /predict
    └── models/
        └── forecaster.py
```

---

## 1. Configure Environment Variables

### Backend (`artifacts/api-server/`)

```bash
cp artifacts/api-server/.env.example artifacts/api-server/.env
```

Edit `artifacts/api-server/.env`:

```env
MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/jetty_db
JWT_SECRET=your_strong_secret_here
ADMIN_USER=admin
ADMIN_PASS=admin123

ORACLE_USER=your_oracle_user
ORACLE_PASSWORD=your_oracle_password
ORACLE_CONNECT_STRING=192.168.1.10:1521/ORCL
ORACLE_TABLE=PRODUCTION_DATA

AI_SERVICE_URL=http://localhost:8000
```

### AI Service (`artifacts/ai-service/`)

```bash
cp artifacts/ai-service/.env.example artifacts/ai-service/.env
```

Edit `artifacts/ai-service/.env`:

```env
MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/jetty_db
```

---

## 2. Install Dependencies

### Backend

```bash
cd artifacts/api-server
npm install
```

### Frontend

```bash
cd artifacts/jetty-frontend
npm install
```

### AI Service

```bash
cd artifacts/ai-service
pip install -r requirements.txt
```

> **Note — using pnpm workspace (optional):**
> From the root folder you can run `pnpm install` to install backend + frontend together.

---

## 3. Run the Services

Open **3 separate terminals**.

### Terminal 1 — Backend

```bash
cd artifacts/api-server
node src/server.js
```

Expected output:
```
[MongoDB] Connected successfully → host=..., db=jetty_db
[Oracle] Connection pool initialized → 192.168.1.10:1521/ORCL (user=...)
Backend running on http://localhost:8080
```

### Terminal 2 — Frontend

```bash
cd artifacts/jetty-frontend
npx vite
```

Open in browser: **http://localhost:3000**
Login with `admin` / `admin123` (or your `ADMIN_USER`/`ADMIN_PASS` values).

### Terminal 3 — AI Service

```bash
cd artifacts/ai-service
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Expected output:
```
INFO: Application startup complete.
INFO: Uvicorn running on http://0.0.0.0:8000
```

---

## 4. Run the Demo Pipeline

### Full pipeline (Oracle → Backend → Cleaning → MongoDB → AI)

```bash
curl -X POST http://localhost:8080/api/import-from-oracle
```

### Simulated pipeline (when Oracle is not reachable — for demo only)

```bash
curl -X POST "http://localhost:8080/api/import-from-oracle?demo=true"
```

### Expected console output (Backend terminal)

```
[Demo Pipeline] Fetching data from Oracle...
[Demo Pipeline] Fetched 20 row(s) from Oracle table "PRODUCTION_DATA" (limit 50).
[Demo Pipeline] Cleaning data...
[Demo Pipeline] Trimmed strings, converted to lowercase, removed null values, normalized field names.
[Demo Pipeline] 20 valid record(s) ready.
[Demo Pipeline] Saving to MongoDB...
[Demo Pipeline] Saved batch "batch_..." with 20 record(s) to MongoDB (collection: cleaned_data).
[Demo Pipeline] AI service analyzed the data → 20 cleaned records available across 1 import batch(es).
[Demo Pipeline] Pipeline completed successfully ✓
```

### Query the AI service directly

```bash
curl http://localhost:8000/analyze
```

Returns:
```json
{
  "status": "ok",
  "total_batches": 1,
  "latest_batch": {
    "batch_id": "batch_...",
    "record_count": 20,
    "fields": ["collection_time", "work_unit_name", "good_qty", ...]
  },
  "summary": "20 cleaned records available across 1 import batch(es)."
}
```

---

## 5. All API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth/login` | Login → returns JWT token |
| `GET` | `/api/health` | Backend health check |
| `POST` | `/api/import-from-oracle` | Run full Oracle→MongoDB pipeline |
| `POST` | `/api/import-from-oracle?demo=true` | Simulated pipeline (no Oracle needed) |
| `GET` | `/api/dashboard` | Dashboard summary data |
| `GET` | `/api/production` | Daily production records |
| `GET` | `/api/kpis` | KPI data |
| `GET` | `/api/forecast` | Forecast data |
| `GET` | `http://localhost:8000/health` | AI service health check |
| `GET` | `http://localhost:8000/analyze` | Read from MongoDB, return summary |
| `POST` | `http://localhost:8000/train` | Train XGBoost forecast model |

---

## 6. Oracle Notes

- The backend uses **Oracle thin mode** — no Oracle Instant Client installation required.
- Set `ORACLE_CONNECT_STRING` to `host:port/service_name` (e.g. `192.168.1.10:1521/ORCL`).
- If Oracle is unreachable, all other features (MongoDB dashboard, AI service) continue to work normally.
- The pipeline endpoint will return a clear error if Oracle cannot be reached.

---

## 7. MongoDB Notes

- Cleaned data is stored in the `cleaned_data` collection.
- Each pipeline run creates one batch document and replaces the previous one (no duplicates).
- Production data is stored in `productionDailies`, KPIs in `kpidailies`, etc.

---

## 8. Authentication

- JWT tokens stored in browser `localStorage` under the key `jetty-token`.
- Tokens expire after 8 hours.
- All write endpoints require the `Authorization: Bearer <token>` header.
- The login endpoint is `POST /api/auth/login` with `{ username, password }` body.
