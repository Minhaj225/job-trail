# JobTrail

A small full-stack MERN app that helps students track job applications during placement season.

## Problem

During placement season a student can have dozens of applications in flight across different companies, each at a different stage. Spreadsheets and notes get stale and hide what needs attention. JobTrail keeps every application in one place, moves each through a clear pipeline (`Wishlist → Applied → OA → Interview → Offer | Rejected`), and shows a dashboard summary of where things stand.

## Features

- Register, log in and log out, with secure session handling (including "log out of all devices")
- Add, view, edit and delete applications (company, role, job type, location, link, applied date, notes)
- Move an application through the status pipeline; every change is recorded in a status timeline
- Search by company or role, filter by status and job type, sort, and paginate; filters live in the URL, so they survive a refresh
- Dashboard with a count per status, a response rate and the five most recently updated applications
- Responsive UI (table on desktop, cards on mobile) with loading, error and empty states
- Logging out in one browser tab logs out the others

## Tech Stack

| Layer       | Choice                                       | Why                                                                               |
| ----------- | -------------------------------------------- | --------------------------------------------------------------------------------- |
| Runtime     | Node.js 22+, ES Modules                      | Modern JavaScript everywhere, no build step on the server                         |
| API         | Express 5                                    | Small, familiar, and async errors reach the error handler without wrappers        |
| Database    | MongoDB + Mongoose                           | Document model fits an application with an embedded status history                |
| Validation  | Zod                                          | One schema language for request bodies, params, queries and environment variables |
| Auth        | jsonwebtoken, bcryptjs, cookie-parser        | Short-lived JWT access tokens, bcrypt-hashed passwords, httpOnly refresh cookie   |
| Hardening   | helmet, cors, express-rate-limit             | Secure headers, locked-down origin, brute-force limits                            |
| Frontend    | Vite + React                                 | Fast dev loop and a plain component model                                         |
| Routing     | react-router v7 (declarative)                | Standard routing; `<BrowserRouter>`/`<Routes>` keeps it easy to explain           |
| Styling     | Tailwind CSS v4                              | Consistent UI without writing custom CSS                                          |
| HTTP client | axios                                        | Interceptors make the silent token refresh simple                                 |
| Feedback    | react-hot-toast, lucide-react                | Toasts and icons with minimal code                                                |
| Testing     | Jest, Supertest, mongodb-memory-server       | Real HTTP and a real (in-memory) database, nothing to install                     |
| Tooling     | ESLint (flat config), Prettier, concurrently | Consistent style; one command starts both apps                                    |

## Architecture

```
┌────────────────────────┐   /api (Vite proxy in dev)   ┌─────────────────────────┐
│ React client (Vite)    │ ───────────────────────────▶ │ Express API             │
│  - access token in JS  │ ◀─────────────────────────── │  helmet · cors · json   │
│    memory only         │      { data } / { error }    │  routes → validate →    │
│  - axios interceptors  │                              │  auth → controllers     │
└────────────────────────┘                              └───────────┬─────────────┘
        refresh cookie (httpOnly, Path=/api/auth)                   │ Mongoose
                                                                    ▼
                                                        ┌─────────────────────────┐
                                                        │ MongoDB                 │
                                                        │  users · sessions ·     │
                                                        │  applications           │
                                                        └─────────────────────────┘
```

### Request lifecycle: `PATCH /api/applications/:id/status`

1. **Client:** `StatusSelect` calls `updateStatus(id, status)`. axios adds `Authorization: Bearer <accessToken>`. If the token has expired, the 401 triggers one silent refresh and the request is retried.
2. **Express:** `helmet` → `cors` → `express.json` (10 kb limit) → `cookieParser` → `/api` routes.
3. **`auth` middleware:** verifies the JWT (pinned algorithm, issuer, audience), checks the token's session is still live in the database, loads the user and sets `req.user`. Failure → `401`.
4. **`validate` middleware:** `:id` must be a 24-hex ObjectId (`400 INVALID_ID`); the body must be exactly `{ status }` with a valid status (`400 VALIDATION_ERROR`). Parsed values go on `req.validated`.
5. **Controller:** loads the application with `{ _id, user: req.user.id }`, so another user's id is a `404`, never a `403`. If the status is unchanged it returns the application as is. Otherwise it sets the status, pushes `{ status, changedAt }` onto `statusHistory` and saves.
6. **Response:** `200 { data: application }`. Any thrown error goes to the central `errorHandler`, which returns the `{ error: { code, message } }` envelope without leaking internals.
7. **Client:** shows a toast and refetches the application, so the badge and timeline update.

### Folder structure

```
job-trail/
├── client/
│   └── src/
│       ├── api/            axios client (in-memory token, silent refresh), auth + applications calls
│       ├── context/        AuthContext (session state, cross-tab logout)
│       ├── hooks/          useApplications, useStats, useDebounce
│       ├── components/
│       │   ├── ui/             Button, Input, Select, Textarea, Badge, Modal, Spinner, Skeleton, EmptyState, ErrorState
│       │   ├── layout/         AppLayout, Navbar, ProtectedRoute, PublicOnlyRoute
│       │   └── applications/   ApplicationForm, ApplicationRow/Card, StatusBadge/Select, FilterBar, StatusTimeline, Pagination, DeleteConfirmModal
│       ├── pages/          Login, Register, Dashboard, Applications, ApplicationDetail, New/EditApplication, NotFound
│       └── utils/          constants, formatDate, getErrorMessage
├── server/
│   ├── src/
│   │   ├── config/         env (Zod-validated), db
│   │   ├── models/         User, Session, Application
│   │   ├── validators/     auth.schema, application.schema
│   │   ├── middleware/     auth, requireSameOrigin, rateLimiters, validate, errorHandler, notFound
│   │   ├── controllers/    auth.controller, application.controller
│   │   ├── routes/         index, auth.routes, application.routes
│   │   ├── utils/          AppError, tokens, escapeRegex, constants
│   │   └── scripts/seed.js
│   └── tests/              auth, session, applications, stats (+ env, db, helpers)
├── docs/                   screenshots, code0-log.md
└── package.json            root scripts
```

### Data model

**User** — `name` (2–50), `email` (unique, lowercase), `password` (bcrypt hash, `select: false`), timestamps.

**Session** — one per login on a device. `user`, `refreshTokenHash` (unique), `previousTokenHash`, `rotatedAt`, `expiresAt` (TTL index: MongoDB deletes expired sessions), `revokedAt`, `userAgent`. The refresh token itself is never stored, only its SHA-256 hash.

**Application** — `user`, `company`, `role`, `status`, `jobType` (`Full-time` | `Internship` | `Contract`), `location`, `jobLink`, `appliedDate`, `notes` (≤ 1000), `statusHistory: [{ status, changedAt }]` (server-managed), timestamps. Indexes: `{ user, updatedAt }` and `{ user, status }`.

## Security & Authentication

Two tokens, each with one job:

|                           | Access token                                                        | Refresh token                                         |
| ------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------- |
| Format                    | JWT (HS256)                                                         | Opaque random string (48 bytes, base64url)            |
| Lifetime                  | 15 minutes                                                          | 7 days, fixed from login (absolute, not sliding)      |
| Where the client keeps it | JS memory only (never localStorage or sessionStorage)               | httpOnly cookie, unreadable by JavaScript             |
| Sent as                   | `Authorization: Bearer <token>` header                              | Cookie, automatically, only to `/api/auth/*`          |
| Stored on the server      | Not stored (stateless signature) + checked against a live `Session` | SHA-256 hash in `Session.refreshTokenHash`            |
| Protects against          | Stolen tokens being useful for long                                 | XSS reading the token; CSRF (SameSite + Origin check) |

**Why this design:** XSS can't read the refresh cookie and there is no token in storage to steal. Normal API routes use the `Authorization` header, which browsers never attach on their own, so CSRF can't touch them. The cookie-based `/auth/*` routes are protected by `SameSite=Strict` plus an `Origin` check. Every request also checks that its session is still live, so logout takes effect immediately, even for access tokens that haven't expired.

### Refresh rotation and reuse detection

Each refresh issues a new refresh token and remembers the previous one. If an old token is replayed after rotation it was probably stolen, so the whole session is revoked.

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as API
    participant D as MongoDB (Session)

    B->>S: POST /auth/refresh (cookie: token T1)
    S->>D: find session by hash(T1)
    D-->>S: active session
    S->>D: set previous = hash(T1), current = hash(T2)
    S-->>B: 200 new access token + Set-Cookie T2

    Note over B,S: Two tabs race, T1 replayed within 10 s
    B->>S: POST /auth/refresh (cookie: T1)
    S->>D: no current match; found as previous, within grace window
    S-->>B: 200 new access token (cookie untouched)

    Note over B,S: T1 replayed after the grace window (likely stolen)
    B->>S: POST /auth/refresh (cookie: T1)
    S->>D: found as previous, outside grace window
    S->>D: revoke session
    S-->>B: 401 SESSION_REVOKED + clear cookie
```

### Protections

- Passwords hashed with bcrypt (12 rounds by default); never selected by default and never returned
- Login takes the same time and returns the same error for an unknown email and a wrong password (no user enumeration)
- Password policy: 8–72 characters with a letter and a number (72 is bcrypt's input limit)
- JWT algorithm, issuer and audience are pinned, so `alg: none` and swapped-algorithm tokens are rejected
- Refresh tokens stored only as hashes; rotation on every refresh with reuse detection
- Refresh cookie: `HttpOnly`, `SameSite=Strict`, `Path=/api/auth`, `Secure` in production
- Origin check (`CSRF_REJECTED`) on the cookie-based `/auth` POST routes
- Logout, logout-all and expiry are enforced on every request via the live-session check
- Rate limits per IP: login 10 / 15 min, register 10 / hour, refresh 60 / 15 min
- `helmet` headers, CORS restricted to `CLIENT_URL`, 10 kb JSON body limit
- Strict Zod schemas reject unknown fields; `sanitizeFilter` blocks query-operator injection
- Search input is regex-escaped; job links must be `http(s)` URLs
- Every application query is scoped to the owner, and other users' ids return `404`
- Error responses never include stack traces; tokens, cookies and passwords are never logged

## API Reference

Base path `/api`. JSON only. Success: `{ "data": ..., "meta": ... }` (`meta` only on lists). Error: `{ "error": { "code", "message", "details?" } }` (`details` only on validation errors). `204` responses have no body.

### Auth

POST routes require an `Origin` header equal to `CLIENT_URL` (browsers send it automatically).

| Method | Path               | Auth              | Behaviour                                                                      | Success                               |
| ------ | ------------------ | ----------------- | ------------------------------------------------------------------------------ | ------------------------------------- |
| POST   | `/auth/register`   | none              | Create user, start a session, set refresh cookie                               | `201 { data: { accessToken, user } }` |
| POST   | `/auth/login`      | none              | Check credentials, start a session, set refresh cookie                         | `200 { data: { accessToken, user } }` |
| POST   | `/auth/refresh`    | cookie            | Rotate the refresh token (with reuse detection), issue a new access token      | `200 { data: { accessToken, user } }` |
| POST   | `/auth/logout`     | cookie (optional) | Revoke the session the cookie belongs to; always clears the cookie; idempotent | `204`                                 |
| POST   | `/auth/logout-all` | access token      | Revoke all of the user's sessions and clear the cookie                         | `204`                                 |
| GET    | `/auth/me`         | access token      | Current user                                                                   | `200 { data: { user } }`              |

### Health and applications

All `/applications` routes require `Authorization: Bearer <accessToken>`.

| Method | Path                       | Body / Query                                        | Success                                                             |
| ------ | -------------------------- | --------------------------------------------------- | ------------------------------------------------------------------- |
| GET    | `/health`                  | none                                                | `200 { data: { status: "ok", db: "connected" \| "disconnected" } }` |
| GET    | `/applications`            | query: `search, status, jobType, sort, page, limit` | `200 { data: [...], meta: { page, limit, total, totalPages } }`     |
| POST   | `/applications`            | create body                                         | `201 { data: application }`                                         |
| GET    | `/applications/stats`      | none                                                | `200 { data: { total, byStatus, responseRate, recent } }`           |
| GET    | `/applications/:id`        | none                                                | `200 { data: application }`                                         |
| PATCH  | `/applications/:id`        | partial update body (no `status`)                   | `200 { data: application }`                                         |
| PATCH  | `/applications/:id/status` | `{ status }`                                        | `200 { data: application }`                                         |
| DELETE | `/applications/:id`        | none                                                | `204`                                                               |

`sort` is one of `updated_desc` (default), `applied_desc`, `applied_asc`, `company_asc`. `limit` is 1–50 (default 10).

Error codes: `VALIDATION_ERROR`, `INVALID_ID`, `INVALID_JSON`, `UNAUTHORIZED`, `TOKEN_EXPIRED`, `SESSION_REVOKED`, `CSRF_REJECTED`, `INVALID_CREDENTIALS`, `EMAIL_TAKEN`, `NOT_FOUND`, `ROUTE_NOT_FOUND`, `TOO_MANY_REQUESTS`, `INTERNAL_ERROR`.

## Prerequisites

- Node.js 22 or newer
- MongoDB, either local (`mongodb://127.0.0.1:27017`) or an Atlas connection string

## Setup

```bash
git clone <repo-url>
cd job-trail
npm run install:all

cp server/.env.example server/.env
cp client/.env.example client/.env
```

Generate a signing secret and put it in `server/.env` as `JWT_ACCESS_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

If MongoDB isn't running locally, set `MONGO_URI` in `server/.env` (for example to an Atlas URI).

## Running

```bash
npm run seed   # creates the demo user and 15 sample applications (safe to re-run)
npm run dev    # starts the API on :5000 and the client on :5173
```

Open <http://localhost:5173> and log in with the demo account:

- Email: `demo@jobtrail.dev`
- Password: `Demo@1234`

Other commands: `npm run lint`, `npm test`, `npm run build --prefix client`.

## Testing

`npm test` runs the server test suite (Jest + Supertest against an in-memory MongoDB, so no database setup is needed). It covers:

- **Auth:** registration, duplicate email, validation, login, and `/auth/me` with forged, expired and malformed tokens
- **Sessions:** hashed storage, refresh rotation, the grace window, reuse detection, logout, logout-all, expired sessions and the Origin (CSRF) check
- **Applications:** CRUD, ownership (other users' ids return 404), search, filters, sorting, pagination, validation and unauthenticated access
- **Stats:** counts, response rate and the recent list

Tests that change data also assert the database state directly.

The UI is checked with this manual checklist (fill in as you verify):

| #   | Workflow                                                                                                | Chrome | Firefox | Mobile |
| --- | ------------------------------------------------------------------------------------------------------- | ------ | ------- | ------ |
| W1  | Register → land on the empty dashboard → "Add application" CTA visible                                  |        |         |        |
| W2  | Add an application → toast → appears in the list and dashboard counts                                   |        |         |        |
| W3  | Change status on the detail page → timeline gets a new entry                                            |        |         |        |
| W4  | Search "goo" + filter Interview → URL updates → refresh keeps the filters                               |        |         |        |
| W5  | Dashboard counts and response rate match the seeded data                                                |        |         |        |
| W6  | Delete with confirmation → removed → counts update                                                      |        |         |        |
| W7  | Refresh the browser → still logged in; no token in storage; cookie is HttpOnly                          |        |         |        |
| W8  | Set `JWT_ACCESS_EXPIRES_IN=30s`, wait 30 s, then act → works seamlessly (401 → `/auth/refresh` → retry) |        |         |        |
| W9  | Two tabs open → log out in one → the other redirects to login                                           |        |         |        |
| W10 | "Log out of all devices" in browser A → browser B's next action redirects to login                      |        |         |        |
| W11 | Server stopped → error state with Retry (no blank screen); double-click Save → one application          |        |         |        |
| W12 | 375 px width is fully usable                                                                            |        |         |        |

## Screenshots

![Dashboard](docs/screenshots/dashboard.png)
![Applications list](docs/screenshots/applications.png)
![Application detail](docs/screenshots/detail.png)
![Form validation](docs/screenshots/form-validation.png)
![Mobile view](docs/screenshots/mobile.png)

Demo video: <link>

## AI Development Experience with Code0

<!-- Written by the developer — see docs/code0-log.md -->

## Bugs Found & Fixed

| #   | Bug | Root cause | Fix |
| --- | --- | ---------- | --- |
|     |     |            |     |

## Scope & Future Enhancements

These are deliberate scope choices for a small project. None of them weakens the authentication model.

- **Email-based flows** (password reset, email verification) need an email provider, which is outside this project's scope.
- **Search** uses an escaped, user-scoped regex, which suits this data size. A very large dataset would move to a MongoDB text index or Atlas Search.
- **Real-time sync** of application data across devices (WebSockets) isn't included. Auth state is synced across tabs.
- **UI testing** uses the documented manual checklist. Automated browser end-to-end tests (for example Playwright) would be the next addition.
- **Runs locally.** When deployed behind HTTPS with `NODE_ENV=production`, the cookie's `secure` flag turns on automatically. If it sits behind a reverse proxy, set `app.set('trust proxy', 1)` so rate limiting sees real client IPs.

## Author

<!-- Author name and links -->
