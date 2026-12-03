# LifeLink Production Deployment Guide (Vercel + Render + Neon + Google OAuth)

## 1. Architecture Overview
- **Frontend**: React + Vite + TypeScript deployed on **Vercel** (`client/`)
- **Backend**: Express + TypeScript + Prisma 7 deployed on **Render** (`server/`)
- **Database**: Shared **Neon PostgreSQL** (`DATABASE_URL` pooled at runtime, `DIRECT_URL` direct for Prisma/SQL migrations)
- **Authentication**: Email/Password (PBKDF2 + JWT) + Google OAuth 2.0 / OIDC ID Token verification (`POST /api/auth/google`)

---

## 2. Google Cloud Console OAuth 2.0 Setup
1. Open [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → OAuth consent screen**.
   - Configure External (or Internal) consent screen with app name **LifeLink**, support email, and scopes `openid`, `email`, `profile`.
2. Go to **Credentials → Create Credentials → OAuth client ID → Web application**.
3. Add **Authorized JavaScript origins**:
   - Local dev: `http://localhost:5173`
   - Production Vercel: `https://<your-vercel-domain>.vercel.app` (and any custom domain)
4. Add **Authorized redirect URIs** (if using redirect flows in addition to GIS):
   - `http://localhost:5173`
   - `https://<your-vercel-domain>.vercel.app`
5. Copy the **Client ID**:
   - Set `GOOGLE_CLIENT_ID` on **Render** (backend)
   - Set `VITE_GOOGLE_CLIENT_ID` on **Vercel** (frontend)
   - **Never** put `GOOGLE_CLIENT_SECRET` in Vercel or any `VITE_` variable.

---

## 3. Render Deployment (Backend API)
Create a **Web Service** in Render (or import `render.yaml` from repository root):
- **Root Directory**: *(leave empty / `.` — monorepo root so `package-lock.json` and workspaces resolve cleanly)*
- **Build Command**:
  ```bash
  npm ci --include=dev && npm run prisma:generate --workspace=server && npm run build --workspace=server
  ```
  *(Note: `--include=dev` is required because `NODE_ENV=production` otherwise causes `npm` to skip `@types/express`, `@types/cors`, `typescript`, and `prisma` during the build step.)*
- **Start Command**:
  ```bash
  npm run start --workspace=server
  ```
- **Health Check Path**: `/api/health/ready`
- **Required Environment Variables on Render**:
  - `NODE_ENV=production`
  - `STORAGE_DRIVER=postgres`
  - `DATABASE_URL` *(Neon pooled connection URL)*
  - `DIRECT_URL` *(Neon direct connection URL)*
  - `JWT_SECRET` *(strong random secret >= 32 chars)*
  - `JWT_EXPIRES_IN=24h`
  - `FRONTEND_URL=https://<your-vercel-domain>.vercel.app`
  - `CORS_ORIGIN=https://<your-vercel-domain>.vercel.app`
  - `GOOGLE_CLIENT_ID` *(same Client ID as Vercel)*
  - `ADMIN_EMAIL`
  - `ADMIN_PASSWORD`

---

## 4. Vercel Deployment (Frontend)
Import the GitHub repository into **Vercel**:
- **Root Directory**: `client`
- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **SPA Rewrites**: Handled by `client/vercel.json`.
- **Required Environment Variables on Vercel**:
  - `VITE_API_URL=https://<your-render-service>.onrender.com/api`
  - `VITE_GOOGLE_CLIENT_ID=<your-google-oauth-client-id>`

---

## 5. Prisma Production Migration Strategy
- Never run `prisma migrate reset`, `prisma db push --force-reset`, or `DROP`/`TRUNCATE` against production Neon.
- Always back up Neon via `pg_dump -Fc` using `DIRECT_URL` before applying any schema migration.
- Review SQL migrations (e.g. `database/migrations/*.sql`) and apply additive changes using `DIRECT_URL` before deploying code that reads new columns.

---

## 6. Rollback Instructions
- **Vercel**: Open **Deployments** → select previous healthy deployment → **Promote to Production**.
- **Render**: Open **Events / Deploys** → select previous healthy build → **Rollback to this deploy**.
- **Neon Database**: Restore from your verified `pg_dump` custom-format backup using `pg_restore` against `DIRECT_URL` only after confirming with the team.
