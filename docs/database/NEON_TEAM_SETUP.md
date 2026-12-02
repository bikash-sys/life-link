# Shared Neon PostgreSQL Setup & Team Database Safety Guide

LifeLink uses a **single shared Neon PostgreSQL database** so all teammates work against the same users, hospitals, inventory, requests, geolocation data, and Google Sheets sync metadata without installing PostgreSQL locally.

---

## 1. Teammate Onboarding (No Local PostgreSQL Required)

1. **Install Prerequisites**:
   - **Node.js** `v20.x` or higher (`node -v`)
   - **Git** (`git --version`)
2. **Clone the Repository**:
   ```bash
   git clone https://github.com/bikash-sys/life-link.git
   cd life-link
   ```
3. **Install Dependencies**:
   ```bash
   npm install
   ```
4. **Configure Backend Environment (`server/.env`)**:
   ```bash
   cp server/.env.example server/.env
   ```
   Open `server/.env` and fill in the shared credentials provided privately by the project lead:
   - `DATABASE_URL`: Neon **pooled** connection string (used by Express + PrismaPg at runtime)
   - `DIRECT_URL`: Neon **direct** connection string (used by Prisma 7 CLI for schema operations)
   - `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
   - `STORAGE_DRIVER=postgres`
   - `PORT=5001`
   - `CORS_ORIGIN=http://localhost:5173`
5. **Generate Prisma Client**:
   ```bash
   npm run prisma:generate --workspace=server
   ```
6. **Run the Application**:
   ```bash
   # Start both backend (http://localhost:5001) and frontend (http://localhost:5173):
   npm run dev
   ```
   Or start them separately:
   ```bash
   npm run dev:server
   npm run dev:client
   ```

---

## 2. Database Safety Rules (Shared Neon Database)

- **Never commit `.env` or `server/.env`** or paste Neon connection strings into code, issues, or docs.
- **Frontend isolation**: Database credentials live only in `server/.env`. Never expose `DATABASE_URL` or `DIRECT_URL` with a `VITE_` prefix.
- **No destructive resets**: Never run `prisma migrate reset`, `prisma db push --force-reset`, `DROP TABLE`, or `TRUNCATE` against the shared Neon database.
- **No automatic seeding on startup**: Starting the server (`npm run dev:server`) never drops, truncates, or seeds tables.
- **Automated tests**: Running `npm test` uses `STORAGE_DRIVER=in-memory` by default so unit tests never touch or mutate the shared Neon database.

---

## 3. Coordinating Schema Changes Across Teammates

1. Pull the latest `main` branch (`git pull --rebase`) before editing `server/prisma/schema.prisma`.
2. Coordinate with the team in chat before applying any schema change to Neon.
3. Prefer **additive, backwards-compatible** SQL/Prisma changes so teammates on slightly older commits do not break.
4. Run `npm run prisma:validate --workspace=server` to verify `schema.prisma`, and apply authorized schema changes using `DIRECT_URL` (via `server/prisma7.config.ts`).
5. Commit `server/prisma/schema.prisma` (and migration files if applicable) and notify teammates to run `npm run prisma:generate --workspace=server`.
