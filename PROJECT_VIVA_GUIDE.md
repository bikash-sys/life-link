# LifeLink – Blood & Medicine Network: Project Viva Guide

This guide explains the **LifeLink** architecture, actual codebase structure, and **Application Programming (AP)** + **Data Engineering (DE)** syllabus concepts implemented in the project. Every file path, function name, and SQL/Prisma feature listed here is present in the codebase.

---

## 1. Project Architecture Overview

LifeLink follows a **Client–Server (Three-Tier) Web Architecture**:

1. **Presentation Layer (`client/`)**: React 18 + TypeScript + Vite single-page application (SPA) communicating over HTTP/JSON via `fetch`.
2. **Application / API Layer (`server/`)**: Node.js + Express REST API structured using **MVC + Service** separation (`routes/` -> `controllers/` -> `services/` -> `db/prisma.ts`), protected by authentication & role middleware and validated with Zod.
3. **Database Layer (`server/prisma/` & `database/`)**: PostgreSQL relational database modeled with Prisma ORM (`schema.prisma`), plus coursework SQL analytics scripts (`database/queries/`).

> **Note on Dual Storage Mode:** For isolated, fast unit testing without requiring a live Postgres server, services check `process.env.STORAGE_DRIVER === 'postgres'` to run Prisma Client against PostgreSQL, or use in-memory `Map` stores during unit tests and offline development.

---

## 2. Folder Structure

### Frontend (`client/src/`)
- `pages/` — Route-level views (`DashboardPage.tsx`, `BloodInventoryPage.tsx`, `MedicineInventoryPage.tsx`, `RequestsPage.tsx`, `FacilitiesPage.tsx`, `ActivityLogsPage.tsx`, `SettingsPage.tsx`, `AdminDashboardPage.tsx`, `LoginPage.tsx`).
- `layouts/` — Shared application frame (`AppLayout.tsx`).
- `components/`
  - `layout/` — `Sidebar.tsx`, `Header.tsx`.
  - `common/` — `MedicalNotice.tsx`, `StatusBadge.tsx` (status & urgency badges), `ConfirmModal.tsx` (destructive action confirmations).
  - `dashboard/` — `StatCard.tsx`, `BloodInventory.tsx`, `MedicineInventory.tsx`, `RecentActivity.tsx`.
  - `blood/` — `BloodOverviewStrip.tsx`, `BloodFilters.tsx`, `BloodBatchTable.tsx`, `AddBloodBatchModal.tsx`, `EditBloodBatchModal.tsx`, `BatchDetailModal.tsx`.
  - `inventory/` — `MedicineBatchTable.tsx`, `AddMedicineBatchModal.tsx`, `EditMedicineBatchModal.tsx`, `AddMasterMedicineModal.tsx`.
  - `requests/` — `RequestForm.tsx`, `MyRequestsView.tsx`, `FacilityDashboard.tsx`.
  - `facilities/` — `FacilityFormModal.tsx`, `FacilityInventoryModal.tsx`.
  - `admin/` — `AdminMetrics.tsx`, `HospitalTable.tsx`, `ApprovalConfirmModal.tsx`.
  - `forms/` — `InputField.tsx`.
- `context/` — `AuthContext.tsx` (React Context for login/session restoration).
- `api/` & `services/` — `api/client.ts` (central HTTP client attaching `Authorization: Bearer <token>`), re-exported in `services/index.ts`.
- `hooks/` — `useDebounce.ts`.
- `utils/` — `formatters.ts`, `inventoryConstants.ts`.
- `types/` — `index.ts`, `api.ts`.
- `styles/` & `index.css` — Design tokens and responsive healthcare stylesheet.

### Backend (`server/src/`)
- `app.ts` — Express app setup, CORS, JSON parsing, route mounting, 404 handler, and global `errorHandler`.
- `index.ts` — Server startup entry point on port `5001` with graceful `SIGINT`/`SIGTERM` shutdown and development starter seeding (`utils/devSeed.ts`).
- `routes/` — Express Router endpoint definitions (`auth.routes.ts`, `admin.routes.ts`, `facility.routes.ts`, `bloodComponent.routes.ts`, `bloodInventory.routes.ts`, `medicine.routes.ts`, `medicineInventory.routes.ts`, `request.routes.ts`, `matching.routes.ts`, `activity.routes.ts`, `dashboard.routes.ts`).
- `controllers/` — HTTP request/response handlers (`auth.controller.ts`, `admin.controller.ts`, `facility.controller.ts`, `inventory.controller.ts`, `request.controller.ts`, `activity.controller.ts`, `dashboard.controller.ts`).
- `services/` — Business rules, RBAC enforcement, and Prisma transactions (`user.service.ts`, `facility.service.ts`, `inventory.service.ts`, `request.service.ts`, `matching.service.ts`, `bloodCompatibility.service.ts`).
- `middleware/` — `auth.middleware.ts` (`authenticate`, `requireAuth`, `requireRoles`) and `errorHandler.middleware.ts`.
- `validators/` — Request input validation (`auth.validator.ts`, `facility.validator.ts`, `inventory.validator.ts`, `request.validator.ts`).
- `repositories/` — `user.repository.ts`, `prismaUser.repository.ts`.
- `db/` — `prisma.ts` (PostgreSQL `pg.Pool` connection pool + `@prisma/adapter-pg` singleton `getPrismaClient()`).
- `utils/` — `jwt.util.ts` (HMAC-SHA256 token signing/verification), `password.util.ts` (salted `scrypt` password hashing), `eventBus.ts` (Node.js `EventEmitter`), `devSeed.ts`.

---

## 3. Syllabus Mapping: AP vs. DE Concepts

### Application Programming (AP) Concepts Implemented
| AP Syllabus Topic | Actual Implementation in LifeLink |
|---|---|
| **Client–Server & HTTP** | React `fetch` client (`client/src/api/client.ts`) sends JSON requests (`GET`, `POST`, `PATCH`, `DELETE`) to Express API (`server/src/app.ts`) and handles HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`). |
| **ES Modules (`import`/`export`)** | Both `client` and `server` use `"type": "module"` in `package.json`. |
| **Asynchronous Execution & Promises** | `async`/`await` and `Promise.all(...)` used across controllers and pages (e.g., `DashboardPage.tsx`, `BloodInventoryPage.tsx`, `inventory.service.ts`). |
| **Node.js `EventEmitter`** | `activityEventBus` in `server/src/utils/eventBus.ts` uses `.on()` and `.emit()` when inventory batches or request statuses change. |
| **Express Router & MVC** | Modular `Router()` files in `server/src/routes/` delegate to controller functions in `server/src/controllers/` and data models via Prisma. |
| **Middleware & `next()` Order** | `app.ts` chains `cors()` -> `express.json()` -> route middleware (`authenticate` -> `requireAuth` -> `requireRoles`) -> controller -> `errorHandler(err, req, res, next)`. |
| **Connection Pooling** | `server/src/db/prisma.ts` initializes a `pg.Pool` with `@prisma/adapter-pg` (`getPrismaClient()`). |
| **Prisma Client CRUD & Generate** | `server/prisma/schema.prisma`, `prisma validate`, `prisma generate`, and `.findMany`, `.findUnique`, `.create`, `.update`, `.delete`. |

### Data Engineering (DE) Concepts Implemented
| DE Syllabus Topic | Actual Implementation in LifeLink |
|---|---|
| **Relational Schema & DDL** | Normalized PostgreSQL tables (`users`, `facilities`, `blood_components`, `blood_inventory`, `medicines`, `medicine_inventory`, `requests`, `request_items`, `inventory_reservations`, `request_status_history`, `audit_logs`) in `server/prisma/schema.prisma` and `database/schema.sql`. |
| **ER Relationships (1:N, M:1)** | A `Facility` has many `BloodInventory`, `MedicineInventory`, and `Request` records; a `Request` has `RequestItem`s and `RequestStatusHistory`; `InventoryReservation` links `RequestItem` to a specific batch. |
| **Normalization (3NF)** | `BloodComponent` and `Medicine` master catalogs are separated from `BloodInventory` and `MedicineInventory` batches so medicine names/strengths/shelf-lives are not duplicated per batch. |
| **Constraints & Indexing** | Unique composite keys (`@@unique([facilityId, batchNumber])`, `@@unique([facilityId, medicineId, batchNumber])`), foreign keys (`onDelete: Cascade` / `Restrict` / `SetNull`), and composite indexes (`@@index([bloodGroup, status, expiryDate])`). |
| **ACID Transactions & Locking** | `prisma.$transaction(...)` with row-level `SELECT ... FOR UPDATE` inside `RequestService` (`request.service.ts`) and atomic reservation updates in `InventoryService` (`inventory.service.ts`) to prevent race-condition double allocation. |
| **SQL Joins, CTEs, CASE & Window Functions** | Implemented in `database/queries/` (`blood_shortage_analytics.sql` uses `WITH` CTE, `JOIN`, `GROUP BY`, `SUM(CASE WHEN ...)`; `expiry_tracking_fifo.sql` uses `ROW_NUMBER() OVER`, `DENSE_RANK() OVER`, and cumulative `SUM() OVER` for FIFO dispatch). |

---

## 4. How Core Workflows Work

### A. Frontend ↔ Backend Communication & Vite Proxy
- `client/src/api/client.ts` defines `apiFetch(path, options)` which prepends `API_BASE` (`http://localhost:5001/api`), attaches `Content-Type: application/json`, and reads the token from `localStorage` (`lifelink_token`) to attach `Authorization: Bearer <token>`.
- `client/vite.config.ts` also proxies `/api` requests to `http://localhost:5001` in development.

### B. Login, Password Hashing & Role Authorization
1. **Password Security (`server/src/utils/password.util.ts`)**: Passwords are never stored in plaintext. A random 16-byte salt is hashed with Node's `crypto.scryptSync` and verified via constant-time `crypto.timingSafeEqual`.
2. **JWT Authentication (`server/src/utils/jwt.util.ts`)**: Upon successful login (`user.service.ts` -> `login()`), the backend signs an HMAC-SHA256 token containing `{ id, email, role, facilityId, approvalStatus }`.
3. **Hospital Approval Flow**: Hospitals register via `POST /api/auth/register-hospital` with `approvalStatus: 'PENDING'` and **receive no login token**. `login()` throws `403 Forbidden` until an `ADMIN` approves them via `POST /api/admin/hospitals/:id/approve`.
4. **Defense-in-Depth**: Frontend hides/disables controls based on role, and **backend middleware (`authenticate`, `requireAuth`, `requireRoles`) + service checks** strictly enforce authorization on every API call.

### C. Blood & Medicine Inventory CRUD (`inventory.controller.ts` & `inventory.service.ts`)
- **Read**: `GET /api/blood-inventory` and `GET /api/medicine-inventory` filter by facility, blood group/medicine, status, expiry, and keyword search, computing `availableUnits = totalUnits - reservedUnits` (or `0` if expired/non-available).
- **Create**: `POST /api/blood-inventory` and `POST /api/medicine-inventory` verify staff/approved hospital/admin role, validate dates and quantities with Zod, check composite uniqueness `(facilityId, batchNumber)`, save the record, and insert an `AuditLog` row.
- **Update**: `PATCH /api/blood-inventory/:id/stock` and `PATCH /api/medicine-inventory/:id/stock` verify that `newTotal >= reservedUnits` so active reservations are never invalidated.
- **Delete**: `DELETE /api/blood-inventory/:id` and `DELETE /api/medicine-inventory/:id` block deletion with `409 Conflict` if `reservedUnits > 0`.

### D. Requests & Atomic Inventory Reservations (`request.service.ts`)
1. **Compatibility Matching**: `GET /api/matching/blood` uses `BloodCompatibilityService` to find exact and medically compatible ABO/Rh donor blood groups sorted by expiry (FIFO) and availability.
2. **Create Requisition**: `POST /api/requests` creates `Request`, `RequestItem`, and initial `RequestStatusHistory` inside a single `prisma.$transaction`.
3. **Approve / Reject / Cancel**: Facility staff or Admin approve (`PENDING -> APPROVED`) or reject (`PENDING -> REJECTED`). Requesters cannot approve their own requests.
4. **Fulfilment**: `PATCH /api/requests/:id/fulfil` validates remaining needed quantity, deducts stock atomically from the chosen batch inside a transaction (`SELECT ... FOR UPDATE`), logs `RequestStatusHistory` + `AuditLog`, and updates status to `PARTIALLY_FULFILLED` or `FULFILLED`.

---

## 5. Key Functions & File Locations

- `getPrismaClient()` — `server/src/db/prisma.ts`
- `authenticate`, `requireAuth`, `requireRoles` — `server/src/middleware/auth.middleware.ts`
- `errorHandler` — `server/src/middleware/errorHandler.middleware.ts`
- `UserService.login()`, `UserService.approveHospital()`, `UserService.updateUserProfile()`, `UserService.changePassword()` — `server/src/services/user.service.ts`
- `InventoryService.createBloodBatch()`, `updateBloodStock()`, `deleteBloodBatch()`, `reserveBloodStock()`, `createMedicineBatch()`, `updateMedicineStock()`, `deleteMedicineBatch()` — `server/src/services/inventory.service.ts`
- `RequestService.createRequest()`, `approveRequest()`, `fulfilRequest()` — `server/src/services/request.service.ts`
- `getDashboardSummaryHandler()` — `server/src/controllers/dashboard.controller.ts`
- `listActivitiesHandler()` — `server/src/controllers/activity.controller.ts`
- `apiClient` & `apiFetch()` — `client/src/api/client.ts`
- `AuthProvider` & `useAuth()` — `client/src/context/AuthContext.tsx`

---

## 6. 25 Likely Professor Viva Questions & Simple Answers

1. **What problem does LifeLink solve?**
   It helps patients, hospitals, blood banks, and pharmacies track live blood component and essential medicine availability, verify healthcare facilities, and process clinical requests safely without stock double-booking.
2. **What architecture does LifeLink use?**
   A three-tier Client–Server architecture: React SPA frontend, Node.js/Express REST API backend following MVC + Service separation, and PostgreSQL relational database managed with Prisma ORM.
3. **Explain how MVC is organized in your backend.**
   Routes (`server/src/routes/`) define URLs and HTTP methods, Controllers (`server/src/controllers/`) parse requests and send JSON responses, and Services/Prisma (`server/src/services/`, `server/prisma/schema.prisma`) handle database queries and business rules.
4. **What is middleware in Express, and what happens if `next()` is not called?**
   Middleware functions run sequentially in the request pipeline (e.g., `cors`, `express.json`, `authenticate`, `requireRoles`). If a middleware neither sends a response nor calls `next()`, the HTTP request hangs. Passing an error to `next(err)` jumps directly to `errorHandler`.
5. **How does `errorHandler` middleware work?**
   Defined with 4 parameters `(err, req, res, next)` in `server/src/middleware/errorHandler.middleware.ts`, it catches thrown `AppError` subclasses and Zod validation errors and returns structured HTTP status codes (`400`, `401`, `403`, `404`, `409`) instead of crashing the server.
6. **How is Node.js asynchronous I/O handled in your project?**
   Database and network operations return Promises and are handled with `async`/`await` inside try/catch blocks, using `Promise.all()` (e.g., loading summary metrics and activity logs concurrently) so the single-threaded Node.js event loop stays non-blocking.
7. **Where did you use `EventEmitter` from the AP syllabus?**
   In `server/src/utils/eventBus.ts`, we created an `EventEmitter` instance (`activityEventBus`), registered a listener with `.on('domain:event', ...)`, and emitted events with `.emit()` when inventory or requests change.
8. **How does PostgreSQL connection pooling work in `prisma.ts`?**
   `pg.Pool` keeps a reusable pool of open PostgreSQL TCP connections instead of opening and closing a new connection on every query, improving throughput and resource efficiency.
9. **What is Prisma Client, and why do we run `prisma generate`?**
   Prisma Client is a type-safe query builder generated from `schema.prisma`. Running `prisma generate` builds TypeScript types matching our tables and enums so mistakes like wrong column names are caught at compile time.
10. **What are the main tables and relationships in your database?**
    `User`, `Facility`, `BloodComponent`, `BloodInventory`, `Medicine`, `MedicineInventory`, `Request`, `RequestItem`, `InventoryReservation`, `RequestStatusHistory`, and `AuditLog`. For example, `Facility` (1) -> `BloodInventory` (N) via `facilityId`.
11. **Why did you separate `BloodComponent` and `Medicine` from inventory batch tables?**
    To achieve **3rd Normal Form (3NF)**. Attributes like `defaultShelfLifeDays`, `storageTempCelsius`, `genericName`, and `strength` depend only on the component or medicine catalog item, not on individual batches. Storing them once prevents update anomalies and saves space.
12. **What composite unique constraint protects inventory batches?**
    `@@unique([facilityId, batchNumber])` on `blood_inventory` and `@@unique([facilityId, medicineId, batchNumber])` on `medicine_inventory`, preventing duplicate batch IDs within the same facility.
13. **Explain the difference between `onDelete: Cascade` and `Restrict` in your schema.**
    `Cascade` (used on `Facility -> BloodInventory` and `Request -> RequestItem`) deletes child rows when the parent is deleted. `Restrict` (used on `BloodComponent -> BloodInventory`) prevents deleting a master catalog item if batches still reference it.
14. **How do you prevent race conditions when fulfilling or reserving blood stock?**
    Inside `prisma.$transaction` (PostgreSQL **ACID** transaction), we lock the target row with `SELECT ... FOR UPDATE`, verify `total_units - reserved_units >= requested`, and then update atomically.
15. **What SQL clauses and functions from the DE syllabus are used in `database/queries/`?**
    `JOIN`, `WHERE`, `GROUP BY`, `ORDER BY`, `CASE WHEN` conditional aggregation (`blood_shortage_analytics.sql`), `WITH` CTEs, and window functions like `ROW_NUMBER() OVER` and `DENSE_RANK() OVER` (`expiry_tracking_fifo.sql`) for FIFO expiry ranking.
16. **How is available stock calculated dynamically?**
    `availableUnits = totalUnits - reservedUnits` when `status === 'AVAILABLE'` and `expiryDate` is not in the past; otherwise `0`.
17. **How are passwords stored safely?**
    Using Node's built-in `crypto.scryptSync` with a random 16-byte per-user salt (`server/src/utils/password.util.ts`) and constant-time comparison via `crypto.timingSafeEqual`.
18. **How does authentication work between React and Express?**
    On login, the server returns a signed JWT (`jwt.util.ts`), which the frontend saves in `localStorage` (`lifelink_token`) and sends automatically in `Authorization: Bearer <token>` headers via `apiClient`.
19. **How do you prevent a normal user from registering as an Admin or approving hospitals?**
    Two layers: `UserService.register()` explicitly rejects any non-`USER` role with `403`, and `/api/admin/*` routes enforce `authenticate`, `requireAuth`, and `requireRoles('ADMIN')` middleware on the backend—never trusting frontend checks alone.
20. **How does the Hospital Approval workflow prevent unapproved hospitals from operating?**
    Hospital signups receive `approvalStatus: 'PENDING'` and no JWT. Attempting to log in returns `403 Forbidden`, and service methods like `enforceFacilityStaffAccess` also verify `approvalStatus === 'APPROVED'`.
21. **How does Blood Compatibility matching work?**
    `BloodCompatibilityService` checks recipient blood group against valid ABO/Rh donor rules (e.g., O- can donate PRBCs to any group, while AB+ can receive from all) and ranks matching facilities by exact match, quantity, and earliest expiry (FIFO).
22. **Why shouldn't a blood or medicine batch with reserved units be deleted?**
    Because active `InventoryReservation` records and approved requests rely on those units. `deleteBloodBatch` and `deleteMedicineBatch` check `batch.reservedUnits > 0` and return `409 Conflict`.
23. **How does the Dashboard avoid hardcoded fake numbers?**
    `DashboardPage.tsx` calls `GET /api/dashboard/summary` and `GET /api/activity`, which aggregate actual `availableUnits`, batch counts, low-stock flags, and active requests directly from backend records.
24. **How do Activity / Logs avoid fake logs?**
    `GET /api/activity` queries actual `AuditLog` and `RequestStatusHistory` entries created during real inventory and requisition mutations, returning an empty list when none exist yet.
25. **Why does the frontend use a Vite proxy (`vite.config.ts`) and central `apiClient` (`client/src/api/client.ts`)?**
    Centralizing `fetch` avoids duplicating header/error-parsing logic across pages, and the Vite proxy forwards `/api` calls to `http://localhost:5001` cleanly during local development.
