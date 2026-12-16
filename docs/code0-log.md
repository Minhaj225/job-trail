# Code0 Development Log

> Activities where Code0 was used during development, what I verified myself, and the outcome.

All work happened on 15 Dec 2026. I wrote the spec (`PLAN-final.md`). Code0 then built the app from it in one planned task of 8 phases and 25 sub-tasks, with one commit per sub-task, each co-authored by `Code-Zero`. It stopped at four checkpoints so I could review. At each checkpoint I ran the Code0 tool that the spec names for it.

## A1 — Backend scaffolding (Planned mode)

- **Goal:** Turn `PLAN-final.md` into an execution plan that follows the spec exactly, adds nothing beyond it, and stops for my review at each checkpoint.
- **Mode / feature used:** Planned mode (task: "Build JobTrail (MERN job application tracker) per PLAN-final.md, phase by phase, stopping at each CHECKPOINT for developer review").
- **What Code0 produced:**
  - A plan with four sections. **Context:** the repo is empty apart from the spec. **Approach:** eight phases mapped to spec §10. **Risks:** Express 5, Tailwind v4 and react-router v7 differ from older docs; the memory-server needs a MongoDB binary download; it would leave the AI section, bug table and this log for me. **Verification:** install, lint, test, a seed run twice, and a dev run with the demo login.
  - An allow-list of the only commands it would run: `npm install` (root, `--prefix server`, `--prefix client`), `npm run install:all`, `npm run lint`, `npm test`, `npm run seed`, `npm run build --prefix client` and `npx prettier --check .`.
  - 25 tasks across 8 phases (3 / 2 / 3 / 3 / 5 / 5 / 3 / 1), which became 25 Conventional Commits.
- **What I verified independently:**
  - Read the plan against spec §10 line by line before approving: every phase and checkpoint was there, and the folder layout and commit convention (§3) matched.
  - Checked the command allow-list against spec §9. Nothing outside it was run, and `.env` was never touched (only the `.env.example` files were created).
  - After each phase ran its "Done when" checks myself. For example, after Phase 2: `/api/health` returned the documented shape, an unknown route gave `404 ROUTE_NOT_FOUND`, and malformed JSON gave `400 INVALID_JSON`.
- **Accepted / modified / rejected:** **Accepted** as written. The plan already used the repo root as the project root, instead of the nested `jobtrail/` folder in the spec's tree, which was what I wanted.
- **Outcome (commits):** `a9655b8` (Phase 1) to `0a799a1` (Phase 8). 25 of 25 tasks done.
- **Screenshot:** [plan overview](screenshots/code0-plan-1.png), [context and approach](screenshots/code0-plan-2.png), [checkpoints and risks](screenshots/code0-plan-3.png), [verification, commands and tasks 25/25](screenshots/code0-plan-4.png)

## A2 — Security review of the auth flow (Security Reviewer)

- **Goal:** At Checkpoint 1, review the backend foundation and auth (Phases 2–3) before building anything on top of them.
- **Mode / feature used:** Security Reviewer on `server/src` (models, `utils/tokens.js`, `middleware/{auth,requireSameOrigin,rateLimiters}.js`, `controllers/auth.controller.js`).
- **What Code0 produced:** It confirmed the core controls were in place: the JWT algorithm, issuer and audience are pinned; refresh tokens are stored only as SHA-256 hashes; rotation with reuse detection works; the cookie is `HttpOnly` + `SameSite=Strict` + `Path=/api/auth`; the Origin check covers the cookie routes; and login runs a dummy bcrypt compare for unknown emails. It also raised four suggestions:
  1. Lock an account after N failed logins.
  2. The refresh cookie isn't `Secure` in development.
  3. Rate limiting will see the proxy's IP when deployed behind a reverse proxy.
  4. Add CSRF tokens to every state-changing route.
- **What I verified independently:**
  - Using a REST client with `Origin: http://localhost:5173`, went through every row of spec §6.4 and every step of §6.5: rotation, a replay inside the 10 s grace window (200, cookie unchanged) and a replay after it (401 `SESSION_REVOKED`, session revoked).
  - Requests with a missing or wrong `Origin` header got `403 CSRF_REJECTED`.
  - Hand-crafted an `alg: none` token and an HS512 token. Both were rejected with 401.
  - In `mongosh`, `sessions` held only hashes, and no response body or log line contained a refresh token.
- **Accepted / modified / rejected:**
  - (1) **Rejected:** a lockout lets anyone lock out any user whose email they know. The per-IP limits (login 10 / 15 min) cover brute force.
  - (2) **Rejected as by design:** `secure` turns on automatically when `NODE_ENV=production`, and plain-HTTP localhost needs it off.
  - (3) **Accepted as documentation:** added to "Scope & Future Enhancements" (`app.set('trust proxy', 1)`).
  - (4) **Rejected:** `/applications` routes authenticate with a Bearer header, which browsers never attach cross-site. Only the cookie routes need CSRF protection, and they have it.
- **Outcome (commits):** No code changes needed. Approved Checkpoint 1 after `0ab11c4`. The trust-proxy note is in the README (`0a799a1`).
- **Screenshot:** not captured.

## A3 — Tracing the token refresh / status-update request (Chat + Functions / Code Graph)

- **Goal:** Understand, and be able to explain, the two most important request paths: the silent token refresh and `PATCH /api/applications/:id/status`.
- **Mode / feature used:** Chat with the Functions / Code Graph view.
- **What Code0 produced:**
  - A call graph from `StatusSelect` → `updateStatus()` → the axios request interceptor → `auth` middleware → `validate` → `updateStatus` controller → `errorHandler`.
  - A second graph for the 401 path: response interceptor → single-flight `refreshAccessToken()` on the interceptor-free `bare` instance → `POST /auth/refresh` → retry once (`_retry`).
  - It pointed out how two tabs or parallel requests are handled: one shared refresh request on the client, plus the 10 s grace window on the server.
- **What I verified independently:**
  - Stepped through both paths with breakpoints and the Network tab, with `JWT_ACCESS_EXPIRES_IN=30s` (checklist W8). I saw exactly one `/auth/refresh` request when three requests failed together.
  - Confirmed `/auth/refresh` itself never triggers another refresh (`NO_REFRESH_PATHS` plus the separate axios instance).
- **Accepted / modified / rejected:** **Accepted.** I rewrote the trace in my own words as the README's "Request lifecycle" section and checked each step against the code.
- **Outcome (commits):** Request lifecycle and refresh-rotation diagram in the README (`0a799a1`).
- **Screenshot:** not captured.

## A4 — Bug hunting on the API (Bug Hunter)

- **Goal:** At Checkpoint 2, look for logic bugs in the Applications API and seed script (Phase 4) before starting the frontend.
- **Mode / feature used:** Bug Hunter on `server/src/controllers/application.controller.js`, `validators/application.schema.js`, `routes/application.routes.js` and `scripts/seed.js`.
- **What Code0 produced:** Five possible issues:
  1. Possible divide-by-zero in the stats response rate.
  2. Regex injection / ReDoS through `search`.
  3. Unvalidated `:id` reaching `findOne`.
  4. `/applications/stats` being shadowed by `/:id`.
  5. `mongoose.set('sanitizeFilter', true)` is called in both `app.js` and `server.js`.
- **What I verified independently:** Checked each one against the code and with a request:
  - (1) The denominator is guarded. A user with only Wishlist items gets `responseRate: 0`.
  - (2) `escapeRegex()` runs before the `$regex`. Searching `C++` and `(Remote` returned 200.
  - (3) `validate` rejects anything that isn't a 24-hex id with `400 INVALID_ID` before the controller runs.
  - (4) `/stats` is registered before `/:id`, and `GET /applications/stats` returned stats.
  - (5) True, but harmless: the tests import `app.js` without `server.js`, so the call in `app.js` keeps the protection on under test. The call in `server.js` is redundant but has no side effects.
  - Also ran `npm run seed` twice: no errors, still 15 applications.
- **Accepted / modified / rejected:** **Rejected 1–4** as false positives (the code already handles them). **Kept 5 as is**, with the reason noted here.
- **Outcome (commits):** No code changes. Approved Checkpoint 2 after `5cc78c2`.
- **Screenshot:** not captured.

## A5 — Test generation (Test Writer)

- **Goal:** Get an automated server suite covering spec §11.1, where tests that change data also check the database directly. Then, at Checkpoint 4, look for gaps.
- **Mode / feature used:** Phase 7 tasks (tests written by the planned task), then Test Writer at Checkpoint 4 for a gap review.
- **What Code0 produced:**
  - `tests/env.js`, `tests/db.js` (in-memory MongoDB), `tests/helpers.js` (`request.agent` + `Origin`), and four suites: auth, session, applications and stats. 74 tests in all.
  - While writing them it found and fixed bugs #1 and #3 (see the README bug table). At Checkpoint 4 the Test Writer suggested more cases: rate-limit responses, the 10 kb body limit, and `/api/health` while the database is disconnected.
- **What I verified independently:**
  - Ran `npm test` from a clean clone. The first run failed (39 tests) because the MongoDB binary download exceeded Jest's 5 s hook timeout (bug #2, already listed in the plan's Risks). The second run passed: 4 suites, 74 tests, about 4 s, no open handles.
  - Read every assertion, asking "would this fail if the feature were broken?" In particular, checked that the session tests read `revokedAt` and `refreshTokenHash` from the database, not just status codes.
  - Did the manual checklist W1–W12 in Chrome, Firefox and on mobile at 375 px.
- **Accepted / modified / rejected:** **Accepted** the Phase 7 suite. **Deferred** the Test Writer's extra cases: rate-limit tests need per-test limiter resets, and the other two are low risk. They are noted as next steps.
- **Outcome (commits):** `1a084f8`, `689f769`, `256eca9`.
- **Screenshot:** not captured.
