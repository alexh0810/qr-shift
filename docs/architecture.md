# Architecture

QRShift is a client-server split: a Next.js client, a standalone Fastify API, and PostgreSQL. The client contains no server code.

## Components

| Component | Where | Responsibility |
| --- | --- | --- |
| Web | Next.js 14 on Vercel (`web/`), no server code | UI, browser-side report and payroll math, the `/api/*` rewrite to the API |
| API | Fastify 5 on Cloud Run (`api/`) | All `/api/*` routes: validation, roles, QR signing, transactions |
| Database | PostgreSQL on Neon | Stores, employees, timelogs, members, corrections, pay periods |
| Auth | Firebase Authentication | Sign-in (email/password, Google); the API verifies ID tokens and issues session cookies |

There is no shared `core` package: payroll and report math run only in the browser, so the server shares no runtime code with the client ([D6](decisions.md)).

### Responsive layout

Workspace pages use `ManagerWorkspaceShell`: a full-height white sidebar flush left from 1024 px (brand, navigation, utility actions at the bottom) and content filling the rest of the width up to 1360 px; on phones the sidebar becomes a top bar with tab navigation. Panels and stat cards use 12 px corners and 1 px borders; controls use 8 px corners. Theme colors in `web/tailwind.config.ts` point at CSS variables through `color-mix`, so opacity modifiers such as `bg-primary/10` produce real tints. The scan page is phone-first and switches to two columns on desktop; the display page enlarges the QR code on desktop. The landing page (`web/src/app/page.tsx`) uses the same tokens: a white header with **Sign in** and **Book Demo** (Features and Who it's for anchor links from 768 px), a two-column hero with a static dashboard preview from 1024 px, the four feature cards, the business checklist beside a sample QR, and a dark closing panel with **Book Demo** and **Contact**; it stacks to one column on phones.

## System overview

```mermaid
flowchart LR
  phone[Employee phone] --> web
  manager[Manager / owner browser] --> web
  display[Store display tablet] --> web
  web[Next.js client<br/>Vercel] -- "/api/* rewrite" --> api[Fastify API<br/>Cloud Run]
  api -- SQL over TLS --> db[(PostgreSQL<br/>Neon)]
  api -- verify session --> auth[Firebase Auth]
```

The browser only talks to the Vercel origin. Vercel forwards `/api/*` to Cloud Run, so session cookies stay first-party. Only the API can reach the database.

```mermaid
sequenceDiagram
  participant B as Browser
  participant F as Firebase Auth
  participant A as API (via Vercel rewrite)
  B->>F: sign in (email/password or Google)
  F-->>B: ID token (email verified)
  B->>A: POST /api/session { idToken }
  A->>F: verifyIdToken, createSessionCookie
  A-->>B: Set-Cookie __session (HttpOnly, SameSite=Strict)
  B->>A: GET /api/manager/:qr_token/dashboard (cookie)
  A->>F: verifySessionCookie(cookie, checkRevoked)
  A->>A: requireRole: store_members lookup
  A-->>B: 200 or 403
```

### Request lifecycle

1. The browser calls a relative `/api/...` URL on the Vercel origin.
2. Vercel rewrites `/api/*` to `API_ORIGIN` (Cloud Run); the `__session` cookie stays first-party.
3. An `onRequest` hook rejects non-GET/HEAD requests whose `Origin` is not `APP_ORIGIN` (403 `forbidden_origin`); body parsing accepts only JSON (415 otherwise).
4. A route `preHandler` verifies the session cookie with Firebase (`requireSession`); `requireRole` also looks up the caller's role in `store_members` in Neon. Public routes skip both.
5. The handler runs its queries (a transaction for clock, correction and close) and answers `{ ... }`. Handlers send expected errors as `{ error, message }` with `sendError`; thrown and framework errors go through the global error handler.

## Security model

**Identity.** Users sign in with Firebase Authentication (email/password or Google). Google sign-in uses a popup only; there is no redirect fallback. The browser posts the Firebase ID token to `POST /api/session`; the API verifies it, requires a verified email, and exchanges it for a Firebase **session cookie** (`__session`, 5 days, `HttpOnly; Secure; SameSite=Strict; Path=/`). Every protected route verifies the cookie with `verifySessionCookie(cookie, true)` (revocation checked), so signing out or disabling an account takes effect immediately. Signing out (`DELETE /api/session`) revokes the user's refresh tokens, which ends their sessions on every device, and then clears the cookie even if revocation fails.

**Authorization.** `store_members(store_id, email, role)` is the only source of access. `requireRole('manager' | 'owner')` is a Fastify `preHandler` that resolves the store from `:storeId` or `:qr_token`, looks up the caller's role and answers **403** unless the role is sufficient (owner satisfies manager). Unknown stores are also 403. Handlers contain no role checks. `requireSession` only requires a signed-in user (used by store creation and `/api/me`). The QR controls (`api/src/routes/qr.ts`: mode, location, timezone, reissue, display-key reset) use `requireRole('owner')` with the store taken from `:storeId`, so managers cannot reach them; `qr_secret` is never returned and `display_key` only to owners. The roster routes (`GET`/`POST /api/admin/stores/:storeId/employees`, `PATCH …/employees/:employeeId`) use `requireRole('manager')`, so a store's managers can add, rename and archive its employees; the members routes and store creation stay owner-only.

**CSRF (three independent layers).**
1. `SameSite=Strict` session cookie; the site and API share one origin through the Vercel rewrite.
2. State-changing routes accept only `application/json`. Form-encoded, multipart and `text/plain` bodies (the CORS "simple" types that cross-site forms can send without a preflight) answer 415 `unsupported_media_type`, and the API sends no CORS headers, so other sites cannot read responses or send credentialed cross-origin JSON.
3. A global `onRequest` hook answers 403 `forbidden_origin` to any non-GET/HEAD request whose `Origin` is not `APP_ORIGIN`, including `POST /api/session`, the public `POST …/clock`, and requests with no `Origin`. Browsers always send `Origin` on `fetch` POSTs, so employees' phones pass. GET routes never mutate state.

Direct calls to the `*.run.app` URL carry no session cookie, so they are unauthenticated. Limit: a single `APP_ORIGIN` means Vercel preview deployments can read through the API but cannot write.

**Public routes.** Scanning needs no account: `GET /api/stores/:qr_token`, `GET …/employees`, `GET …/scan-ticket`, `POST …/clock`. In display mode the clock call needs a ticket (see [QR signing](#qr-signing)). `GET /api/display/:storeId/qr` is also unauthenticated but needs the store's `display_key` in the `x-display-key` header; it answers 401 `invalid_display_key` for an unknown store, a printed store, or a missing or wrong key, so it reveals nothing about which case applies. Secrets are compared with `timingSafeEqual`.

## Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | API | Neon connection string |
| `FIREBASE_PROJECT_ID` | API | Firebase project for token and session-cookie verification (`qr-shift-f2063`); credentials come from the runtime service account (Application Default Credentials) |
| `APP_ORIGIN` | API | The site's origin (`https://…`, no path); state-changing requests from any other origin are refused. The API refuses to start without it |
| `API_ORIGIN` | Web (Vercel) | Cloud Run URL the `/api/*` rewrite forwards to; required in production and previews, defaults to `http://127.0.0.1:8080` locally |
| `PORT` | API | Listen port, default `8080` (Cloud Run sets it) |
| `NODE_ENV` | API | `production` enables request logging and the `Secure` cookie flag |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID` | Web | Firebase web SDK config (public values) |
| `NEXT_PUBLIC_DEMO_BOOKING_URL`, `NEXT_PUBLIC_CONTACT_EMAIL` | Web | Landing page links: demo booking (Calendly) and `mailto:` contact (`web/src/lib/site-config.ts`) |

## Repository layout

| Path | Responsibility |
| --- | --- |
| `web/` | UI only, no server code. Routes: `/` landing, `/display/[storeId]`, `/scan/[qr_token]`, `/dashboard/[qr_token]`, `/reports/[qr_token]`, `/roster/[qr_token]` (the store admin roster: `StoreDetail` from the store page with `managerView`, roster only, no members or QR panels), `/stores` ("My stores", the store admin overview; on the store admin pages the sidebar lists **My stores**, **Dashboard**, **Reports** and **Roster**, plus a store switcher when the user has more than one store, fed by `me.stores` from `AuthGuard`; the signed-in user's stores from `GET /api/me`, listed once each, every row opening that store's Dashboard (Reports and Roster are in the store sidebar; owners reach the store page from the Admin console); entry points are **Sign in** on `/` and **My stores** on `/admin`; `AuthGuard` passes `me` to a render-prop child), `/admin` and `/admin/users` (the admin console, laid out in the same `ManagerWorkspaceShell` and `WorkspacePanel` frame as the manager pages, with **Stores** and **Users** in the sidebar from `adminNavItems`; **Users** (`AdminUsersPage`) lists everyone who can sign in to the owner's stores, grouped by email from `GET /api/admin/stores/:storeId/members` per store, and adds a manager to several stores at once by calling the members POST once per picked store; the stores list links each store (**Manage store**) to `/admin/stores/[storeId]` (`StoreDetailPage`), a store page with the employee roster plus who can sign in per store via `StoreMembersPanel`, and the QR mode (a two-option switch, **Printed QR** or **Display QR**, with a one-line hint for the current mode), display link, store location and QR reissue via `QrSettingsPanel`, which calls the owner QR endpoints; the display key lives in component state only, never in storage or a query string; when the browser blocks clipboard writes, **Copy token** and **Copy link** show a message with the text to copy by hand instead of the browser error; removing a member, resetting the display link, reissuing the QR and closing a pay period ask first in an in-page `ConfirmDialog` (`useConfirm`, an `alertdialog` with Cancel focused and Escape to cancel), never a browser popup); sign-in via the Firebase web SDK (`LoginPanel`, `AuthGuard`) |
| `api/` | Fastify REST API; `buildApp()` in `src/app.ts` is the entry used by both the server and tests. Operator scripts in `api/scripts`: `assign-owner` and `seed-demo-stores` (turns demo stores into named stores with staff and shift history from `src/demo-stores.ts`; see docs/operations.md) |

## Data model

PostgreSQL schema, defined in `api/src/db/schema.ts` with Drizzle and migrated with drizzle-kit (`api/drizzle/`). Attendance is an append-only event log: each scan inserts one `IN` or `OUT` row; shifts and payroll totals are derived from it.

```mermaid
erDiagram
  stores ||--o{ employees : has
  stores ||--o{ timelogs : records
  employees ||--o{ timelogs : clocks
  stores ||--o{ store_members : grants
  timelogs ||--o{ corrections : "audited by"
  stores ||--o{ pay_periods : closes
  stores {
    text id PK
    text name
    text qr_token UK
    timestamptz created_at
    qr_mode qr_mode "display or printed, default printed"
    text qr_secret "HMAC key for the rotating QR, null until display mode is first enabled"
    text display_key "credential of the display tablet, null until display mode is first enabled"
    float lat "store location, null until configured"
    float lng "store location, null until configured"
    int radius_m "geofence radius in metres, default 150"
    text timezone "IANA name, default UTC; pay-period dates are read in this zone"
  }
  employees {
    text id PK
    text store_id FK
    text name
    employee_status status
    timestamptz created_at
  }
  timelogs {
    text id PK
    text employee_id FK
    text store_id FK
    timelog_type type
    timestamptz timestamp
    location_status "inside, outside, unknown or null"
  }
  store_members {
    text store_id PK
    text email PK
    member_role role
  }
  corrections {
    text id PK
    text timelog_id FK
    timestamptz old_timestamp "null when the OUT was added by the correction"
    timestamptz new_timestamp
    text changed_by "email of the manager, from the session"
    text reason "3 to 500 chars, enforced by the API and a CHECK"
    timestamptz created_at
  }
  pay_periods {
    text id PK
    text store_id FK
    date starts_on "local date in the store timezone"
    date ends_on "local date, not before starts_on (CHECK)"
    timestamptz closed_at
    text closed_by "email of the manager, from the session"
  }
```

Primary keys are text so the IDs and printed QR tokens that came from the original data carry over unchanged. Column names are snake_case to match the domain types in the web app.

`store_members` grants a signed-in email a role on a store: `owner` or `manager`. Emails are stored trimmed and lowercase (`normalizeEmail`), the primary key is `(store_id, email)` and an index on `email` serves the "my stores" lookup. Queries live in `api/src/db/repo.ts`: `getMemberRole`, `getMemberships` (newest store first) and `assignOwnerToAllStores`.

Store creation on `/admin` optionally calls `POST /api/admin/stores/:storeId/members` once per manager email after the store exists; failures are listed under the success message and do not roll back the store.

`corrections` is append-only (no update or delete route): one row per timelog whose timestamp changed, written in the same transaction as the timelog update (`saveReportCorrection`). An added OUT is a row with `old_timestamp` null and the new OUT's id. The foreign key has no cascade, so deleting an audited timelog fails instead of dropping history.

## Reports page

Managers edit clock-in and clock-out times inline on `/reports/[qr_token]`. An edit commits on blur or Enter and shows immediately, then the reason dialog opens. Save posts the correction with the reason and the page refetches the snapshot; Cancel and save errors also refetch, which reverts the optimistic row (an error stays in the banner). Same-day future clock-out edits remain device-local drafts: they never ask for a reason and write no audit rows.

The report range filter uses the browser's local days, while pay periods are locked by local date in the store timezone. When the two zones differ, the shifts shown at a range's edges can differ from those locked; the API check is authoritative.

Printing: **Print / PDF** calls `window.print()`. Tailwind `print:` utilities hide the navigation bar, filters and buttons, render the time inputs as plain text and keep the summary, closed-period banners and tables; `globals.css` sets the `@page` margin ([D19](decisions.md)).

`attachCorrections` maps the snapshot's correction rows to timesheet rows by timelog id (the row's clock-in and clock-out logs), oldest first. A row with at least one edit shows an Edited badge, a native `<details>` that lists every edit: original and new time, who, when and why. The CSV `Edited` column is `Yes` for shifts with at least one edit and empty otherwise. Tailwind scans `src/features` as well as `src/app` and `src/components`.

Closing a pay period: the **Close period** button sits next to Refresh and appears only when the selected range ends before today (store timezone) and overlaps no closed period. It confirms, posts the range to `/api/manager/[qr_token]/pay-periods` and refetches. Each closed period overlapping the range shows as a banner with who closed it and when. Edits are blocked in the browser before the reason dialog opens when the shift's old or new clock-in or clock-out falls in a closed period (`rowInClosedPeriod`, using the store timezone); the API `period_closed` 409 is the real guard and the same message is shown for it. The snapshot's `pay_periods` and `store.timezone` are optional so the web can deploy before the API: they fall back to no periods and `UTC`. Owners set the store timezone in the QR settings panel on `/admin`, and stores created from the web send the browser's timezone.

## Cutover (phase 2, finished)

The production switch from the Next.js handlers and Firestore to this API and Postgres was done once ([D7](decisions.md)); the legacy code was deleted in phase 3 and last exists at tag `phase-2`.

```mermaid
sequenceDiagram
  participant D as Developer
  participant N as Neon
  participant C as Cloud Run
  participant V as Vercel
  D->>N: migrate schema, import Firestore data (script at tag phase-2)
  D->>C: deploy API revision, smoke-test its tagged URL
  D->>V: set API_ORIGIN, redeploy (Preview first, then production)
  V->>C: /api/* rewrite now serves all traffic
  Note over D,V: rollback was unsetting API_ORIGIN; closed in phase 3 (D11)
```

## Deployment

The API ships as a Docker image (`api/Dockerfile`, Node 22, non-root user) to Cloud Run in `europe-west3`, next to Neon in Frankfurt. Cloud Run scales to zero when idle and is capped at 3 instances, which keeps it inside the free tier and under Neon's connection limit. See [operations](operations.md).

## Error codes

| Code | Status | Meaning |
| --- | --- | --- |
| `not_found` | 404 | Unknown route |
| `store_not_found` | 404 | Store missing (public, manager and owner employee routes) |
| `invalid_request` | 400 | Missing or malformed body fields (clock, report correction, owner create-store); any other framework 4xx |
| `payload_too_large` | 413 | Request body over the size limit |
| `invalid_transition` | 400 | Clock action does not follow the employee's latest log |
| `clock_failed` | 400 | Clock action could not be saved |
| `invalid_range`, `future_correction_not_supported`, `report_correction_failed` | 400 | Report correction rejected |
| `reason_required`, `reason_too_long` | 400 | Report correction without a usable reason |
| `invalid_period` | 400 | Close-period dates missing, not real `YYYY-MM-DD` dates, or start after end |
| `period_not_ended` | 400 | Close-period end date is today or later in the store timezone |
| `period_overlap` | 409 | Close-period range overlaps an already closed period |
| `period_closed` | 409 | Report correction touches a timelog whose old or new store-local date is in a closed period |
| `employee_not_found` | 404 | Employee missing |
| `employee_store_mismatch`, `duplicate_employee_name`, `invalid_employee_name`, `no_employee_changes`, `employee_create_failed`, `employee_update_failed` | 400 | Employee changes rejected |
| `not_display_mode` | 400 | Scan ticket requested for a store in printed mode, or an owner reissue or display-key reset on a printed store |
| `invalid_display_key` | 401 | Display QR requested with an unknown store, a printed store, or a missing or wrong `x-display-key` |
| `invalid_qr_mode` | 400 | Owner set a QR mode other than `display` or `printed` |
| `invalid_location` | 400 | Owner location outside lat/lng bounds, a half-set pair, or a radius that is not an integer from 25 to 1000 |
| `invalid_timezone` | 400 | Store creation, demo store or owner timezone change with a name that is not a valid IANA timezone |
| `qr_required` | 403 | Clock at a display-mode store without a ticket |
| `qr_expired` | 403 | Display QR older than 60 s or clock ticket older than 120 s, tampered, for another store, or its `w`/`sig` missing or malformed |
| `unauthenticated` | 401 | No valid session cookie |
| `forbidden` | 403 | Signed in, but no (or too low a) role in that store; also unknown stores |
| `invalid_token` | 401 | Firebase ID token rejected at sign-in |
| `email_not_verified` | 403 | Firebase account email is not verified |
| `forbidden_origin` | 403 | State-changing request from another origin |
| `invalid_email`, `already_member`, `cannot_remove_owner`, `member_add_failed`, `member_remove_failed` | 400 | Manager membership change rejected |
| `member_not_found` | 404 | No manager with that email in the store |
| `unsupported_media_type` | 415 | Body is not `application/json` |
| `internal_error` | 500 | Unexpected failure; details only in the server log. Includes Firebase outages: only `auth/*` rejections count as 401, anything else is a 500 |
| `db_unavailable` | 503 | Health check cannot reach the database |

## QR signing

Display-mode QR codes carry no state on the server. For a store with `qr_secret`:

- `window = floor(serverNow / 30 s)`, `sig = base64url(HMAC-SHA256(qr_secret, JSON.stringify(["w", storeId, window])))`.
- `scan-ticket` accepts the current or previous window, so a QR works for at most 60 s after it first appears on the display. Older or future windows, tampered signatures and other stores' signatures are rejected.
- A ticket is `{ storeId, exp = now + 120 s, mac = HMAC(qr_secret, JSON.stringify(["t", storeId, exp])) }`. The `w`/`t` tags and JSON encoding keep tickets and window signatures from being interchangeable, whatever characters a store id contains.
- All comparisons use `timingSafeEqual`; only the server clock is used; an empty secret never verifies.
- Reissuing the QR (new `qr_secret`) invalidates every outstanding display QR and ticket at once. It touches only the display QR: the printed `/scan/{qr_token}` URL is not signed and `qr_token` never changes, so printed codes are unaffected. While a store is in display mode, a printed code (no `w`/`sig`) cannot clock in; it works again when the owner switches back to printed.

Code: `api/src/qr.ts`.

### Display page

The tablet opens `/display/[storeId]#<display_key>`. The key is read from the URL fragment, so the browser never sends it to a server except in the `x-display-key` header of `GET /api/display/:storeId/qr`, and it does not appear in logs or `Referer`. The page renders `/scan/{qr_token}?w&sig` as a QR with `qrcode.react` and re-fetches at each window boundary (`refresh_in_ms`). A 401 `invalid_display_key` shows a "link is no longer valid" message and stops polling; network errors keep retrying every 5 s while the last QR stays on screen. For online demos, `/display/[storeId]?demo=1#<display_key>` adds a **Simulate scan** button under the QR that opens the current scan URL in a 390×844 popup window; without `?demo=1` the button is not rendered.

### Scan page

For a display-mode store the scan page reads `w`/`sig` from the URL, exchanges them for a ticket (kept in memory only) before the roster is usable (the parameters leave the address bar only after a successful exchange or a `qr_expired` answer, so a transient failure keeps them and a retry works within their ~60 s validity), and sends the ticket with `POST /clock`. It shows "QR code expired" when `w`/`sig` are missing, when `scan-ticket` answers `qr_expired`, or when `/clock` answers `qr_expired` or `qr_required` (for example after more than 120 s on the name picker). Reloading the page therefore also needs a fresh scan. Only clocking is gated: the roster is readable with the printed token or a display link. Printed-mode stores skip all of this.

### Clock-in sequences

```mermaid
sequenceDiagram
  participant T as Display tablet
  participant E as Employee phone
  participant A as API
  T->>A: GET /api/display/:storeId/qr (x-display-key)
  A-->>T: { qr_token, window, sig }
  T-->>E: QR /scan/{qr_token}?w&sig
  E->>A: GET scan-ticket?w&sig
  A-->>E: ticket (120 s)
  E->>A: POST /clock { employeeId, requestedAction, ticket }
  A-->>E: 200 or 403 qr_expired
```

Printed mode skips the ticket: the phone posts `/clock` directly.

### Report correction

```mermaid
sequenceDiagram
  participant M as Manager browser
  participant A as API
  participant D as Postgres
  M->>A: POST /api/manager/:qr/reports { times, reason }
  A->>A: requireRole(manager), validate body and reason
  A->>D: BEGIN, lock store row FOR SHARE, load closed periods
  A->>D: lock employee and timelogs
  A->>A: reject period_closed if an old or new timestamp is in a closed period
  A->>D: UPDATE timelogs (changed ones), INSERT corrections (one per change)
  D-->>A: COMMIT
  A-->>M: 200 { ok, clockOutLogId }
```

The reports snapshot (`GET`) returns the correction history next to the timelogs, and the web attaches it to timesheet rows by timelog id. It also lists the closed `pay_periods`.

### Close pay period

```mermaid
sequenceDiagram
  participant M as Manager browser
  participant A as API
  participant D as Postgres
  M->>A: POST /api/manager/:qr/pay-periods { starts_on, ends_on }
  A->>A: requireRole(manager), validate dates
  A->>D: BEGIN, lock store row FOR UPDATE
  A->>D: reject if ends_on is not before today (store zone), reject overlap
  A->>D: INSERT pay_periods
  D-->>A: COMMIT
  A-->>M: 200 { pay_period }
```

Close takes the store row `FOR UPDATE` and corrections take it `FOR SHARE`, so a close waits for corrections in flight and later corrections see the new period; no table lock is needed. A period is stored once and never changes ([D18](decisions.md)).

A timestamp belongs to the period that contains its local date in the store timezone (`localDate(instant, store.timezone)`, [D17](decisions.md)), with both ends of the period inclusive. A correction is checked against both the old and the new timestamp of each timelog it touches, so a shift cannot be moved out of or into a closed period. Clock-ins are not checked: they use the server clock, and a period can be closed only after its last day.

### Location flag

Printed stores can carry `lat`, `lng` and `radius_m` (default 150). `POST /clock` accepts an optional `location { lat, lng, accuracy }` and the API stores a `location_status` on the new timelog:

- `inside` if the distance is at most `radius_m + min(accuracy, 100 m)`.
- `outside` if it is farther.
- `unknown` if the location is missing, malformed or `accuracy` is above 200 m.
- `null` if the store has no coordinates, runs in display mode, or the row predates this feature.

The scan page asks for geolocation on load, in printed mode only, and waits at most 5 s. It sends `{ lat, lng, accuracy }` or nothing; denial or timeout never blocks clocking, and coordinates are kept in memory only. Browsers require HTTPS for geolocation (Vercel provides it).

Reports show a warning icon next to the date of a shift when its clock-in or clock-out was `outside` or `unknown`, and the CSV has a `Location` column (`Inside`, `Outside`, `Unknown` or empty). A shift takes the worst status of its two events (`outside` > `unknown` > `inside`); shifts without a recorded status (display mode, stores without coordinates, rows from before this feature) show nothing and export an empty cell.

The flag never blocks a clock action. The migration is expand-only (nullable columns, `radius_m` has a default).

```mermaid
sequenceDiagram
  participant E as Employee phone
  participant A as API
  E->>A: POST /clock { employeeId, requestedAction, location }
  A->>A: classify (haversine vs store lat/lng)
  A-->>E: 200 { action, timestamp }
  Note over A: timelog row stores location_status
```
