# JETTY Production Control System

## Architecture

Three-service monorepo:

| Service | Stack | Port |
|---------|-------|------|
| **Frontend** | React + Vite + Tailwind CSS | 24172 |
| **Backend** | Node.js + Express + MongoDB + Oracle | 8080 |
| **AI Service** | Python FastAPI + XGBoost | 8000 |

Traffic is proxied through port 80. All API calls use `/api/*` prefix.

## Key Features

- **Dashboard** — real-time KPIs, production chart, alerts, forecast widget
- **Production** — CRUD table for daily production records
- **KPIs** — OEE, availability, performance, quality trends
- **Forecast** — XGBoost-powered production predictions
- **Admin Parameters** — full CRUD for system parameters (2 values per param, categories, units)
- **Authentication** — JWT login backed by MongoDB AdminUser; bcrypt password hashing
- **Password Reset** — 5-minute token flow; dev mode returns link in response if no SMTP configured
- **Auto-Refresh** — every 5 minutes, silent (no spinner), with countdown indicator + manual button

## File Structure

```
backend/
  app.js                   — Express app + route registration
  server/server.js         — Server entry point
  routes/
    auth.js                — login, forgot-password, reset-password, update-email
    parameters.js          — CRUD /api/parameters (requireAuth)
    production.js, kpis.js, dashboard.js, forecast.js, ...
  models/
    AdminUser.js           — bcrypt-hashed admin (bootstrapped from env vars)
    PasswordResetToken.js  — 5-min TTL tokens
    Parameter.js           — name, label, value1, value2, unit, category
  middlewares/
    auth.js                — requireAuth JWT middleware

frontend/src/
  pages/
    Dashboard.jsx          — auto-refresh + silent refresh + RefreshIndicator
    Production.jsx         — auto-refresh + silent refresh
    Kpis.jsx               — auto-refresh + silent refresh
    ParametersPage.jsx     — full CRUD admin parameters page
    Login.jsx              — forgot password link
    ForgotPassword.jsx     — email form, dev-mode shows reset link
    ResetPassword.jsx      — token validation, countdown, password strength
  components/
    RefreshIndicator.jsx   — "Actualiser" button + "HH:MM · M:SS" countdown pill
    FilterBar.jsx          — accepts refreshNode prop to host RefreshIndicator
    StatusBar.jsx          — "Auto · 5 min" badge in top bar
    Sidebar.jsx            — includes Parameters Admin nav link
  hooks/
    useAutoRefresh.js      — 5-min interval, pauses when tab hidden, tracks lastRefreshed
  i18n/translations.js     — FR / EN / ZH for all keys including params.* and refresh.*
```

## Environment Variables

| Variable | Purpose |
|----------|---------|
| `JWT_SECRET` | JWT signing key |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `ORACLE_PASSWORD` | Oracle DB password |
| `SESSION_SECRET` | Express session secret |
| `ADMIN_USER` | Bootstrap admin username (default: admin) |
| `ADMIN_PASS` | Bootstrap admin password (default: admin123) |
| `ADMIN_EMAIL` | Admin email for password reset |
| `SMTP_HOST/USER/PASS` | Optional — enable real email; dev mode if absent |
| `FRONTEND_URL` | Used to build reset links in emails |

## Auto-Refresh Design

- `useAutoRefresh(callback, 5min)` — fires `callback` every 5 minutes
- Pages use a **silent refresh** variant: updates data without showing loading spinner
- `RefreshIndicator` shows: last-updated time · countdown to next refresh
- Tab visibility API: pauses when hidden, catches up on resume
- Manual "Actualiser" button resets the countdown cycle
- StatusBar shows persistent "Auto · 5 min" badge

## Password Reset Flow

1. User clicks "Mot de passe oublié ?" on Login page
2. Enters email → `POST /api/auth/forgot-password`
3. Token created in MongoDB (5-min TTL), email sent via nodemailer
4. Dev mode (no SMTP): `{ devMode: true, resetLink }` shown in UI
5. Link → `/reset-password/:token` → validates token, shows countdown
6. User sets new password → token marked used, bcrypt hash updated
