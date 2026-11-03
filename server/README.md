# IIITU LeavePass Backend API — Phase 2.3: Leave Application Model & APIs

Modular, production-grade Express.js & MongoDB/Mongoose backend API for IIITU LeavePass.

---

## 1. Environment Configuration

Copy `server/.env.example` to `server/.env` before running the backend.

| Variable | Description | Default / Example | Required |
| :--- | :--- | :--- | :--- |
| `PORT` | Listening port for Express HTTP server | `5000` (or `5001` if macOS AirPlay Receiver occupies 5000) | No |
| `MONGODB_URI` | MongoDB connection URI (Standalone or Atlas) | `mongodb://127.0.0.1:27017/iiitu_leavepass` | **Yes** |
| `CLIENT_URL` | Frontend origin for CORS allow-listing | `http://localhost:5173` | No |
| `NODE_ENV` | Application environment (`development`, `production`, `test`) | `development` | No |
| `JWT_SECRET` | Cryptographic secret for signing JWTs (min 32 chars in production) | Set via `.env` (never commit real secrets) | **Yes** |
| `JWT_EXPIRES_IN` | Duration before issued JWT expires | `1d` | No |

### Production Security Invariants
In `NODE_ENV=production`:
- The server will **refuse to boot** if `JWT_SECRET` is unset, shorter than 32 characters, or uses known default placeholder strings.
- Predictable fallback keys are strictly disabled.

---

## 2. Password & Credential Security

- **Hashing Algorithm**: Passwords are mathematically hashed using `bcryptjs` with a work factor of 10 salt rounds.
- **Asynchronous Execution**: Comparisons and hash calculations utilize non-blocking asynchronous APIs (`bcrypt.compare`, `bcrypt.hash`).
- **Timing Attack Mitigation**: When an unrecognized email attempts login, a dummy bcrypt comparison is executed against a pre-computed hash so response timing does not leak account existence.
- **Generic Error Responses**: Both unknown emails, invalid passwords, and deactivated accounts return identical 401 envelopes: `"Invalid email or password."`.
- **Zero Leakage**:
  - `passwordHash` is configured with `select: false` on the Mongoose schema, preventing selection in standard queries.
  - Safe transformations on `.toJSON()`, `.toObject()`, and `.toSafeObject()` delete `passwordHash` and `__v`.
  - Credentials and plaintext passwords are never logged to console or logs.
  - Input length guards (254 chars email, 128 chars password) prevent resource-exhaustion attacks.

---

## 3. Leave Application Model & Lifecycle (Phase 2.3)

### Schema Overview (`server/src/models/LeaveApplication.js`)
- `applicationId`: String unique index (e.g. `LA-2026-1021`).
- `student`: ObjectId reference to `User` (the applying student).
- `studentId`: Roll number (e.g. `22BCE1045`).
- `studentName`: Student's full name.
- `hostel`: Student's assigned hostel.
- `room`: Student's room number.
- `leaveType`: Enum (`'Home Visit'`, `'Medical'`, `'Emergency'`, `'Academic'`, `'Other'`).
- `startDate` & `startTime`: Departure date (`YYYY-MM-DD`) and time.
- `endDate` & `expectedReturnTime`: Return date (`YYYY-MM-DD`) and curfew time.
- `destination` & `reason`: Travel destination and detailed explanation (min 10 characters).
- `parentName` & `parentPhone`: Guardian contact details.
- `status`: Current lifecycle state.
- Lifecycle tracking timestamps: `submittedAt`, `parentVerifiedAt`, `wardenApprovedAt`, `headWardenApprovedAt`, `exitRecordedAt`, `returnRecordedAt`, `rejectedAt`.
- Authority metadata: `parentVerifiedBy`, `wardenApprovedBy`, `headWardenApprovedBy`, `exitSecurityGuard`, `returnSecurityGuard`, `rejectedBy`.
- Security pass credentials: `leaveToken` (e.g. `LP-2026-8921`), `tokenExpiresAt`.
- `history`: Sequential audit timeline tracking stages, timestamps, and notes.

### Complete Lifecycle State Machine
```
[Draft]
   │
   ▼
[Pending Parent Verification] ──(Rejected)──► [Rejected]
   │
   ▼ (Parent OTP / Warden Desk)
[Parent Verified] ─────────────(Rejected)──► [Rejected]
   │
   ▼ (Warden Recommendation)
[Pending Head Warden Approval] (Rejected)──► [Rejected]
   │
   ▼ (Head Warden Final Sign-off)
[Approved] (Digital Leave Pass Issued: LP-YYYY-XXXX)
   │
   ▼ (Security Gate Terminal)
[Exit Recorded]
   │
   ▼ (Security Gate Terminal)
[Completed]
```

---

## 4. Leave Application API Contracts (`/api/leaves`)

All leave routes require a valid `Authorization: Bearer <token>` header. Identity and roles are strictly database-verified.

### 1. `POST /api/leaves`
- **Role**: `student`
- **Body**:
  ```json
  {
    "leaveType": "Home Visit",
    "startDate": "2026-09-12",
    "startTime": "08:00",
    "endDate": "2026-09-15",
    "expectedReturnTime": "20:00",
    "destination": "Jaipur, Rajasthan",
    "reason": "Attending elder sister marriage ceremony and family gathering.",
    "parentName": "Suresh Sharma",
    "parentPhone": "9812345678",
    "isDraft": false
  }
  ```
- **Response (`201 Created`)**: Returns created application with generated `applicationId` (e.g. `LA-2026-8921`) and status `Pending Parent Verification` (or `Draft` if `isDraft: true`).

### 2. `GET /api/leaves`
- **Roles**: All authenticated roles (automatically scoped by database role):
  - `student`: Returns only applications created by the authenticated student.
  - `parent`: Returns only applications for students verified in `parentStudentIds`.
  - `warden`: Returns applications for assigned hostel or all hostels.
  - `head_warden`, `security`, `admin`: Returns all applications across hostels.
- **Query Params**: `status`, `hostel`, `search`, `studentId`.

### 3. `GET /api/leaves/:id`
- **Roles**: Authorized users.
- **Privacy Enforcement**: Returns 403 Forbidden if a student or parent attempts to inspect an unlinked/unauthorized application.

### 4. `POST /api/leaves/:id/verify-parent`
- **Role**: `warden`, `head_warden`
- **Body**: `{ "method": "Phone Call Confirmation", "notes": "Father verbally consented over call." }`
- **Response (`200 OK`)**: Transitions status to `Parent Verified`.

### 5. `POST /api/leaves/:id/parent-respond`
- **Role**: `parent`
- **Body**:
  ```json
  {
    "decision": "approve",
    "otpVerified": true,
    "remarks": "Travel plans confirmed with Aarav."
  }
  ```
  *(Or `decision: "reject"` with mandatory `remarks`)*
- **Response (`200 OK`)**: Transitions status to `Parent Verified` or `Rejected`.

### 6. `POST /api/leaves/:id/approve-warden`
- **Role**: `warden`, `head_warden`
- **Body**: `{ "remarks": "Attendance criteria verified. Recommended." }`
- **Response (`200 OK`)**: Transitions status to `Pending Head Warden Approval`.

### 7. `POST /api/leaves/:id/approve-head-warden`
- **Role**: `head_warden`
- **Body**: `{ "remarks": "Sanctioned by Chief Warden." }`
- **Response (`200 OK`)**: Transitions status to `Approved`, issues unique `leaveToken` (e.g. `LP-2026-8921`) and sets `tokenExpiresAt`.

### 8. `POST /api/leaves/:id/reject`
- **Role**: `warden`, `head_warden`
- **Body**: `{ "reason": "Attendance below minimum threshold." }`
- **Response (`200 OK`)**: Transitions status to `Rejected`. Prohibited if student has already exited or completed travel.

### 9. `GET /api/leaves/validate-token/:token`
- **Role**: `security`, `warden`, `head_warden`, `admin`
- **Response (`200 OK`)**: Returns token status:
  - `VALID`: Student authorized to exit.
  - `VALID_FOR_RETURN`: Student has exited; pass ready for return logging.
  - `ALREADY_USED`: Leave cycle already completed.
  - `REVOKED`: Leave was rejected.
  - `INVALID`: Unrecognized token.

### 10. `POST /api/leaves/:id/record-exit`
- **Role**: `security`
- **Body**: `{ "gate": "Gate #1 (Main Entrance)" }`
- **Response (`200 OK`)**: Transitions status to `Exit Recorded`.

### 11. `POST /api/leaves/:id/record-return`
- **Role**: `security`
- **Body**: `{ "gate": "Gate #1 (Main Entrance)", "remarks": "Returned on schedule." }`
- **Response (`200 OK`)**: Transitions status to `Completed`.

---

## 5. Security Hardening & Concurrency Protection (Phase 2.3 Hardening Audit)

### 1. Cryptographically Secure Token Generation (CSPRNG)
- Replaced pseudo-random generator with Node.js `crypto.randomBytes()`:
  - `applicationId`: Format `LA-YYYY-XXXXXX` (e.g. `LA-2026-6D9142`, 3 bytes / 6 hex characters).
  - `leaveToken`: Format `LP-YYYY-XXXXXXXX` (e.g. `LP-2026-92B1FD61`, 4 bytes / 8 hex characters, over 4.29 billion combinations).
- Eliminates predictability, replay feasibility, and sequential token estimation.

### 2. Token Expiration Enforcement
- Every digital pass carries a `tokenExpiresAt` timestamp.
- **Security Validation (`GET /validate-token/:token`)**: Checks current timestamp against `tokenExpiresAt`. If expired, responds with status `EXPIRED` and disallows departure.
- **Exit Recording (`POST /:id/record-exit`)**: Gate exit is strictly refused (HTTP 400) if the pass has expired.

### 3. Atomic Concurrency Control (TOCTOU Elimination)
- Concurrency race conditions are eliminated using MongoDB atomic conditional updates (`findOneAndUpdate` with state preconditions) instead of read-then-save patterns:
  - `verifyParentConsent`: Atomic condition `{ parentVerifiedAt: null, status: PENDING_PARENT }` (returns 409 Conflict if modified concurrently).
  - `parentRespond`: Atomic condition `{ status: PENDING_PARENT }`.
  - `approveByWarden`: Atomic condition `{ wardenApprovedAt: null, status: PARENT_VERIFIED }`.
  - `approveByHeadWarden`: Atomic condition `{ headWardenApprovedAt: null, status: PENDING_HEAD_WARDEN }`.
  - `rejectApplication`: Atomic condition `{ status: { $nin: ['Rejected', 'Exit Recorded', 'Completed'] } }`.
  - `recordExit`: Atomic condition `{ status: APPROVED, exitRecordedAt: null }`.
  - `recordReturn`: Atomic condition `{ status: EXIT_RECORDED, returnRecordedAt: null }`.

### 4. Warden Hostel Jurisdiction Scoping
- Wardens assigned to a specific hostel (`req.user.hostel`) are strictly restricted:
  - Applications list is filtered to their assigned hostel.
  - Viewing single application outside their hostel returns `403 Forbidden`.
  - Desk parent verification, approval recommendation, and rejection for students of other hostels return `403 Forbidden`.

### 5. Security Terminal PII Sanitization
- `validatePassToken` response is scrubbed via `sanitizeAppForSecurity()`:
  - **Excluded**: Parent phone number, parent name, student private reasons, parent verification internal notes, warden confidential remarks, head warden remarks.
  - **Preserved for Gate Operation**: Student name, roll number, hostel, room number, leave type, destination, authorized date/time window, status, pass token, expiration timestamp, recorded exit/return timestamps.

### 6. Strengthened Input & Transition Validation
- **Date Format**: Validated against `^\d{4}-\d{2}-\d{2}$` (YYYY-MM-DD).
- **Same-Day Curfew Ordering**: Rejects applications where departure time is later than or equal to expected return time for single-day leaves.
- **Rejection Reasons**: Requires a non-empty explanation of at least 5 characters for both parent and administrator rejections.

---

## 6. Running Tests

```bash
cd server

# Run all test suites (Auth & User Model + Hardened Leave Applications)
npm test

# Run Leave Application Test Suite only
npm run test:leaves

# Run Authentication & User Model Test Suite only
npm run test:auth

# Run Backend Foundation Test Suite
npm run test:foundation
```
