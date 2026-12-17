# Handoff: fail fast, friendly errors, monitoring

Goal: no request hangs longer than 15 s; every failure leaves one structured log line and a Sentry event; uptime and
timed jobs are watched from outside; calendar-sync problems are visible in the app.
Stack today: Next.js App Router on Vercel Pro (functions `dub1`), Supabase Postgres via Supavisor, Drizzle + postgres.js,
Better Auth, Vercel Cron for `/api/jobs/*`, `CalendarPort` / `EmailPort` adapters.

**Read first:** `docs/adr/0002-action-results.md`. Server actions return `ActionResult`
(`{ ok: true, data } | { ok: false, code, messageKey, fields? }`) via `runAction()` / `runOptimistic()`
(`src/server/action.ts`); redirects and unknown errors are rethrown. Keep that shape and those helpers. A minimal
`src/server/errors.ts` (A4) and `src/server/log.ts` (B1) already exist: extend them, don't start over.
`docs/handoff/loading-and-optimistic/HANDOFF.md` refers to sections A3 to A6 here by number.

Rules: branch from `main`, tests first, small commits, one PR per task group (A, B, C) is fine. Never log or send to
Sentry: client names, emails, phone numbers, Instagram handles, notes, tokens, `DATABASE_URL`. Booking/stylist ids are OK.
Every new integration is a no-op when its env var is unset (local, CI, tests need no accounts).

**Do first:** `docs/handoff/db-connections/HANDOFF.md` Task 0 (`idle_timeout`, `connect_timeout`, `max_lifetime`;
not in `src/db/client.ts` yet). This handoff builds on it.

## A. Fail fast

### A1. Database timeouts
- `src/db/clientOptions`: `connect_timeout: 10` (s), `idle_timeout: 20`, plus startup params
  `connection: { statement_timeout: 8000, lock_timeout: 5000, idle_in_transaction_session_timeout: 15000 }`.
- Supavisor may drop startup params. Add a check (integration test locally; a one-off script against staging on both
  5432 and 6543) that runs `SHOW statement_timeout`. If the pooler drops them, add a migration
  `ALTER ROLE <app role> SET statement_timeout = '8s'` (same for lock and idle-in-transaction) and document it.
- Seed CLI: `SET lock_timeout = '5s'` before `TRUNCATE`; on lock timeout exit with a clear message.

### A2. Outbound call timeouts
- Google Calendar adapter: every request `AbortSignal.timeout(8000)`. Email adapters: 10 s.
- Timeouts and non-2xx responses surface as `ExternalServiceError` (A4), never as an unhandled rejection. It carries
  `service`, HTTP status and the truncated response body from `docs/handoff/gcal-list-fix/HANDOFF.md` step 3.

### A3. Function time limits
- Pages, server actions and `/api/*`: `maxDuration = 15`. `/api/jobs/*`: `maxDuration = 60`.
  Prefer `vercel.json` `functions` globs or route segment config; record which in `docs/handoff/architecture/`.
- Jobs process in batches and stop starting new work after ~45 s, returning what they did (next run continues).

### A4. Error types and mapping
- Already in `src/server/errors.ts`: `AppError(code, messageKey)`, `ConflictError`, `ValidationError(fields)`,
  `DbUnavailableError`, `BookingError` mapping, `toFailure()` with DB codes `ECONNREFUSED`, `ECONNRESET`, `ETIMEDOUT`,
  `CONNECT_TIMEOUT`, `CONNECTION_CLOSED`, `57P01`, `57P03`, `53300`. Keep the names `code` / `messageKey`.
- Add: `ExternalServiceError` (`service: "google" | "email"`, code `external_service`, messageKey `generic`),
  `NotFoundError`, and DB codes `57014` (statement timeout) and `55P03` (lock timeout) mapped to `db_unavailable`.
  Add any new `ErrorCode` / `MessageKey` values to `src/lib/action-result` and their copy to `toastMessage()`.
- Pages and route handlers (not actions) throw; `toFailure()` is only for actions. Unit-test each new mapping.

### A5. Friendly error UI
- `app/global-error.tsx`, `app/error.tsx`, `app/not-found.tsx`, plus `error.tsx` in the client booking segment and `/me`.
- Client copy (plain English): "Something went wrong on our side. Try again in a minute, or message us on Instagram."
  Buttons: Try again (`reset()`), Instagram link. Use the stylist's handle if the page already has it, else the salon
  account from config `SALON_INSTAGRAM_URL` (default `https://instagram.com/orb.plus`). Show `Ref: {error.digest}`
  small. Error UI must not query the DB.
- Styling per `docs/handoff/design/` tokens; no new design needed beyond reusing the C4 layout.

### A6. Booking submit never double-books
- The conflict box, keeping typed values and rollback toasts are specified in the loading-and-optimistic handoff and
  ride on `ActionResult`. This section only adds the double-submit guard and retry rules.
- C3 form renders a `submit_key` (uuid) hidden field. Add nullable unique `booking.submit_key`. Booking action: same key
  again → return the existing booking (redirect to `/b/{code}`), no second insert. Same for C6 change and S6 add.
- Page data reads (`getBusy` excluded) retry once after 300 ms only on `DbUnavailableError`. Actions are never retried
  automatically (ADR 0002); the user's Try again is safe because of `submit_key`. No retry on validation or conflict.

## B. Visibility

### B1. Logger
- Extend `src/server/log.ts` (today `warn(msg, fields)` only; keep that signature and the `msg` key): add `info` and
  `error`, one JSON line each (`{level, msg, requestId, bookingId?, stylistId?, userId?, code?, service?, status?,
  durationMs?}`). Field allow-list; unknown fields dropped. Existing `optimistic_rollback` calls keep working.
- `requestId` from `x-vercel-id` header when present, else random.
- `runAction()`: `ConflictError` / `ValidationError` / `BookingError` → `log.info`; `db_unavailable` and
  `external_service` → `log.error` (B2 also reports them).

### B2. Sentry
- `@sentry/nextjs` with `instrumentation.ts` (`onRequestError`), `instrumentation-client.ts`, `global-error.tsx`
  capture. Org in the **EU region** (DSN host `*.ingest.de.sentry.io`).
- Config: `sendDefaultPii: false`, `tracesSampleRate: 0.1`, Session Replay **not** installed, `environment` = `VERCEL_ENV`.
  `beforeSend` / `beforeSendTransaction` scrubber: drop request body, cookies, query string values, user IP; redact
  emails, `@handles` and phone-like strings in messages and breadcrumbs. Unit-test the scrubber with sample events.
- Tag events with `requestId`, `code`, `bookingId` where known. Ignore `NotFoundError` and `ValidationError`.
- ADR 0002 gap: action failures are returned, not thrown, so `onRequestError` never sees them. In `runAction()`,
  `captureException` the original error when the result code is `db_unavailable` or `external_service` (not for
  conflict, validation or booking codes). Rethrown unknown errors are already captured by `onRequestError`.
- The scrubber also truncates and redacts Google response bodies carried by `ExternalServiceError` (A2).
- Disabled when `SENTRY_DSN` unset. Source maps upload only when `SENTRY_AUTH_TOKEN` is set (Vercel build).
- Env: `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`.

### B3. Health endpoint
- `GET /api/health`: `select 1` with a 3 s timeout. 200 `{"status":"ok"}` or 503 `{"status":"error","check":"db"}`.
  `Cache-Control: no-store`. Public, excluded from auth middleware, no version or env info, no Google/email calls.
- Integration tests: ok against test DB; 503 with an unreachable `DATABASE_URL` within 5 s.

### B4. Job heartbeats and run log
- `src/lib/heartbeat.ts`: `beat(job, "ok" | "fail")` GETs `HEARTBEAT_URL_<JOB>` (Better Stack; failure = same URL +
  `/fail`), 3 s timeout, errors swallowed and logged. No-op when unset.
- Env: `HEARTBEAT_URL_REMINDERS`, `HEARTBEAT_URL_CALENDAR_SYNC`, `HEARTBEAT_URL_EXPIRE_PENDING`.
- New table `job_run` (id, job, started_at, finished_at, ok, processed, failed, error_code). Each job writes one row;
  keep 14 days (job deletes older rows). Jobs return non-2xx when the run fails as a whole.
- `expire-pending` beats every run even when approval is off.

### B5. Calendar-sync problems surfaced
- Add `booking.gcal_sync_since` (timestamptz, set when status becomes `pending`/`failed`, cleared on `ok`) and
  `booking.gcal_alerted_at`.
- `calendar-sync` job: bookings `failed`/`pending` with `gcal_sync_since` older than 30 min and `gcal_alerted_at` null →
  `Sentry.captureMessage("gcal_sync_stuck", warning)` with booking id + error code only, set `gcal_alerted_at`.
- Stylist `calendar_status` changes to `needs_reconnect` → one Sentry warning (stylist id only). Stylist emails are
  off on staging (`EMAIL_DRIVER=recording`), so this is how the operator learns.
- S1: under the reconnect banner, "{n} upcoming bookings are not in your Google Calendar yet" when n > 0.
- A1: "System status" box: last successful run per job (from `job_run`, red if older than 3x its interval), count of
  unsynced upcoming bookings, stylists with `needs_reconnect`. Read-only.

## C. Docs and checks
- `.env.example`: all new keys, empty. `docs/handoff/architecture/`: new `errors-and-monitoring.md` (timeouts table,
  error types, which env enables what, how to test locally).
- Tests: unit (A4 new mappings, `runAction()` reports `db_unavailable` to Sentry once and conflict not at all,
  scrubber, heartbeat, logger allow-list), integration (A6 double submit = 1 booking, B3, B4 `job_run` rows, B5
  stuck-sync alert once), Playwright using the existing fault cookies (`src/server/test-faults.ts`, only behind
  `testLoginEnabled()`): `e2e-fail` on a booking action shows the toast and Try again books once; `e2e-delay` of 20 s
  on a page ends at the 15 s limit with the A5 page. Add a fault for page errors only if those two can't reach A5.
- Existing tests stay green. CI unchanged except new tests.

## Out of scope
Vercel log drains, status page, SMS/phone alerting, alerting the salon. Account setup (Sentry, Better Stack monitors)
is done by hand outside the repo.

## Check after deploy
- `/api/health` returns 200; Better Stack shows 3 heartbeats arriving.
- Break `DATABASE_URL` on a preview: pages show the A5 page within ~15 s, Sentry gets one event with no personal data.
