# LifeLink — Request & Fulfilment Lifecycle

**Version**: 1.0 — November 2026  
**Tracks**: AP-06 (Blood Compatibility), AP-07 (Requisition Lifecycle), AP-08 (Frontend Integration)

---

## 1. Overview

The request system allows authenticated users to submit blood and medicine requests directed at registered facilities. Facility staff approve, reject, or fulfil requests. All transitions are validated, atomic, and audited.

---

## 2. Status Transition Diagram

```
                    ┌──────────────────────────┐
                    │                          │
              ┌─────▼─────┐              ┌─────▼──────┐
  CREATE ───► │  PENDING  │──(staff)───► │  APPROVED  │
              └─────┬─────┘              └─────┬──────┘
                    │                          │
              ┌─────▼─────┐              ┌─────▼──────┐
              │ REJECTED  │              │ FULFILLED  │
              └───────────┘              └────────────┘
                    │
              ┌─────▼─────┐
              │ CANCELLED │   (user/staff cancels — allowed from PENDING or APPROVED)
              └───────────┘
```

| Transition | Who | Rule |
|---|---|---|
| PENDING → APPROVED | FACILITY_STAFF / ADMIN | Staff must belong to request's facility |
| PENDING → REJECTED | FACILITY_STAFF / ADMIN | Staff must belong to request's facility |
| PENDING → CANCELLED | Requester / Staff | Staff must belong to request's facility |
| APPROVED → FULFILLED | FACILITY_STAFF / ADMIN | Atomic inventory deduction; idempotency key supported |
| APPROVED → CANCELLED | Requester / Staff | Allowed before fulfilment |
| Any → Any (other) | — | **Rejected** with 400 |

---

## 3. API Endpoints

### 3.1 Request CRUD

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/requests` | USER / STAFF / ADMIN | Create a blood or medicine request |
| `GET` | `/api/requests` | USER / STAFF / ADMIN | List own requests (users) or all requests (admin) |
| `GET` | `/api/requests/:id` | Owner / STAFF / ADMIN | Get request detail + status history + transactions |

### 3.2 Lifecycle Actions

| Method | Path | Auth | Description |
|---|---|---|---|
| `PATCH` | `/api/requests/:id/approve` | FACILITY_STAFF / ADMIN | Approve a PENDING request |
| `PATCH` | `/api/requests/:id/reject` | FACILITY_STAFF / ADMIN | Reject a PENDING request |
| `PATCH` | `/api/requests/:id/cancel` | Requester / STAFF / ADMIN | Cancel a PENDING or APPROVED request |
| `PATCH` | `/api/requests/:id/fulfil` | FACILITY_STAFF / ADMIN | Fulfil an APPROVED request (deducts stock atomically) |

### 3.3 Facility Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/facilities/:facilityId/requests` | FACILITY_STAFF / ADMIN | List all requests assigned to a facility |
| `GET` | `/api/facilities/:facilityId/transactions` | FACILITY_STAFF / ADMIN | List fulfilment transaction history for a facility |

### 3.4 Inventory Matching (Public)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/matching/blood` | None | Find facilities with compatible blood stock |
| `GET` | `/api/matching/medicine` | None | Find facilities with available medicine stock |

---

## 4. Request Payload Examples

### 4.1 Create Blood Request

```json
POST /api/requests
Authorization: Bearer <token>

{
  "requestType": "BLOOD",
  "facilityId": "uuid",
  "bloodGroup": "O-",
  "bloodComponentId": "uuid",
  "quantity": 2,
  "urgency": "URGENT",
  "requiredBy": "2026-12-15",
  "notes": "Post-operative patient"
}
```

**Response `201`**:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "requestType": "BLOOD",
    "status": "PENDING",
    "requesterId": "uuid",
    "facilityId": "uuid",
    "items": [{ "bloodGroup": "O-", "componentId": "uuid", "quantity": 2 }],
    "createdAt": "2026-11-28T17:00:00Z"
  }
}
```

### 4.2 Create Medicine Request

```json
POST /api/requests
Authorization: Bearer <token>

{
  "requestType": "MEDICINE",
  "facilityId": "uuid",
  "medicineId": "uuid",
  "quantity": 10,
  "urgency": "STANDARD",
  "notes": "Monthly restock"
}
```

### 4.3 Approve Request

```json
PATCH /api/requests/:id/approve
Authorization: Bearer <staff-token>

{
  "notes": "Stock verified, approval granted"
}
```

### 4.4 Fulfil Request

```json
PATCH /api/requests/:id/fulfil
Authorization: Bearer <staff-token>

{
  "batchId": "uuid",
  "quantity": 2,
  "notes": "Units dispatched",
  "idempotencyKey": "fulfil-req-abc123"
}
```

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "FULFILLED",
    "items": [{ "quantityFulfilled": 2 }]
  }
}
```

---

## 5. Blood Compatibility Rules

Compatibility is determined by **blood component category**:

| Component Code(s) | Category | Rule |
|---|---|---|
| `PRBC`, `WHOLE_BLOOD`, (default) | **RBC** | Standard ABO/Rh crossmatch — O- is universal donor |
| `FFP`, `PLASMA`, `CRYOPRECIPITATE` | **PLASMA** | Inverse ABO — AB is universal plasma donor, O is universal recipient |
| `PLATELETS`, `PLT` | **PLATELETS** | ABO-identical preferred; AB fallback accepted |

### RBC Compatibility Matrix

| Recipient | Compatible Donors |
|---|---|
| O- | O- |
| O+ | O+, O- |
| A- | A-, O- |
| A+ | A+, A-, O+, O- |
| B- | B-, O- |
| B+ | B+, B-, O+, O- |
| AB- | AB-, A-, B-, O- |
| AB+ | AB+, AB-, A+, A-, B+, B-, O+, O- *(universal recipient)* |

Matching returns both **exact** (same blood group) and **compatible** batches, sorted by exact-match priority → geographic proximity.

---

## 6. Inventory Matching Query Parameters

### Blood Matching: `GET /api/matching/blood`

| Parameter | Type | Required | Description |
|---|---|---|---|
| `bloodGroup` | `A+\|A-\|B+\|B-\|AB+\|AB-\|O+\|O-` | ✅ | Recipient blood group. **Must be URL-encoded** (`AB%2B`) |
| `componentId` | UUID | — | Blood component UUID (preferred over `componentCode`) |
| `componentCode` | string | — | Component code fallback (e.g., `PRBC`, `FFP`) |
| `quantity` | integer | — | Required units (default: 1) |
| `city` | string | — | Narrow matches by city |
| `state` | string | — | Narrow matches by state |
| `latitude` | number | — | GPS latitude for distance sorting |
| `longitude` | number | — | GPS longitude for distance sorting |
| `verifiedOnly` | `true\|false` | — | Only return verified facilities (default: `false`) |

> [!IMPORTANT]
> Blood group values containing `+` must be **URL-encoded as `%2B`** when passed as query parameters, e.g. `bloodGroup=AB%2B`. Sending `AB+` will be decoded as `AB ` (space) by HTTP servers, causing a 400 validation error.

### Medicine Matching: `GET /api/matching/medicine`

| Parameter | Type | Required | Description |
|---|---|---|---|
| `medicineId` | UUID | ✅ | Medicine catalogue UUID |
| `quantity` | integer | — | Required units (default: 1) |
| `city` / `state` / `latitude` / `longitude` | — | — | Location filters |
| `verifiedOnly` | `true\|false` | — | Default: `false` |
| `allowPartial` | `true\|false` | — | Include facilities that can't fulfil the full quantity (default: `false`) |

---

## 7. Authorization Matrix

| Action | USER | FACILITY_STAFF | ADMIN |
|---|---|---|---|
| Create request | ✅ | ✅ | ✅ |
| View own requests | ✅ | ✅ | ✅ |
| View any request | ❌ | own facility | ✅ |
| Approve / Reject | ❌ | own facility | ✅ |
| Cancel | own requests | own facility | ✅ |
| Fulfil | ❌ | own facility | ✅ |
| View facility requests | ❌ | own facility | ✅ |

> [!NOTE]
> "Own facility" means the staff member's `facilityId` matches the request's `facilityId`. Cross-facility actions return `403 Forbidden`.

---

## 8. Fulfilment Safety

### Atomic Transactions
In PostgreSQL mode (`STORAGE_DRIVER=postgres`), fulfilment uses a `BEGIN` / `COMMIT` block with `SELECT ... FOR UPDATE` row-level locking on the inventory batch, preventing double-deduction under concurrent requests.

### Idempotency
Supply an optional `idempotencyKey` (string, 4–120 chars) in the fulfil payload. If the same key is detected for the same request, the previous result is returned without re-applying the deduction.

### Race Condition Prevention
- Postgres path: `FOR UPDATE` lock on batch row
- In-memory path: synchronous deduction inside a single-threaded Node.js event loop; idempotency `Set` prevents duplicate keys

---

## 9. Status History & Auditability

Every status transition is recorded in the `request_status_history` table (PostgreSQL) or in-memory equivalent, with:
- `fromStatus` / `toStatus`
- `changedById` (actor)
- `changedAt` timestamp
- Optional `notes`

Fulfilment events are recorded as `audit_logs` with `entityType = 'REQUEST_FULFILMENT'` and include batch ID, quantity, and actor.

Retrieve via `GET /api/requests/:id` → `data.statusHistory` and `data.transactions`.

---

## 10. Local Development

```bash
# Start backend (PostgreSQL mode)
cd server
STORAGE_DRIVER=postgres node dist/index.js

# Start backend (in-memory — no DB needed)
cd server
node dist/index.js

# Health check
curl http://localhost:5001/health

# Blood matching (note %2B for AB+)
curl "http://localhost:5001/api/matching/blood?bloodGroup=AB%2B&quantity=2"

# Medicine matching
curl "http://localhost:5001/api/matching/medicine?medicineId=<uuid>&quantity=5"
```

---

## 11. Test Coverage

| Test File | Cases | Scope |
|---|---|---|
| `tests/request.test.ts` | 59 | Full lifecycle: auth, create, approve, reject, cancel, fulfil, matching, pagination |
| `tests/bloodCompatibility.test.ts` | 36 | Pure unit: RBC/PLASMA/PLATELETS matrices, `isCompatible`, edge cases |
