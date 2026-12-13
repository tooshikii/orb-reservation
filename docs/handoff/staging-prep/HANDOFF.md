# Handoff: prepare `main` for the staging deployment

Staging = Vercel Production environment (`*.vercel.app`, from `main`), Supabase Postgres (West EU, Ireland) via Supavisor,
`CALENDAR_DRIVER=google`, `EMAIL_DRIVER=resend`, `E2E_LOGIN` unset. Previews stay fake calendar + test login.
Rules: branch from `main`, tests first, small commits, open a PR. Never print, log or commit secret values or real email addresses.

## Task 1: seed accepts real emails (from step-4 handoff, not built yet)

Spec unchanged from `handoff/step4-real-google/HANDOFF.md` Task 1:
`seed(db, { now, adminEmail?, stylistEmail? })`; only the CLI entry reads `SEED_ADMIN_EMAIL` / `SEED_STYLIST_EMAIL`;
trim, lowercase, zod `.email()`, must differ; tests/e2e never pick up the env values; `.env.example` gets both keys empty.

## Task 2: staging seed mode

Staging uses the real Google Calendar: any seeded booking would be pushed into Sei's real calendar by
`/api/jobs/calendar-sync`, and the reminders job would email `.test` addresses through Resend.

- `seed(db, { mode: "demo" | "staging" })`, default `demo` (today's behaviour). CLI reads `SEED_MODE`.
- `staging` inserts: salon, admin user, Sei user + stylist row, Sei's services and working hours.
  No clients, bookings, booking blocks, seeded week off or manage_miss rows.
- Tests: staging mode → zero rows in client/booking/booking_block; demo mode unchanged.

## Task 3: seed refuses to wipe a remote database

`TRUNCATE` on staging would delete real bookings.
- CLI entry: if the `DATABASE_URL` host is not `localhost`/`127.0.0.1`/the docker-compose host, exit with a clear message
  unless `SEED_ALLOW_REMOTE=1`. Print the host (never the password) before seeding.
- Unit test the host check.

## Task 4: database client works on Supabase Supavisor

Supabase's transaction pooler (port 6543) doesn't support prepared statements
(https://supabase.com/docs/guides/troubleshooting/disabling-prepared-statements-qL8lEL).
- `src/db/client.ts`: `postgres(url, { prepare: false, max: process.env.VERCEL ? 1 : 5, onnotice })`.
  `prepare: false` everywhere is fine (local Docker too); keep one client per server instance (module-level singleton if not already).
- Migrations (`pnpm db:migrate`) are run by hand from the laptop against the session pooler (5432). No build-step migration.
- Existing integration tests must still pass.

## Task 5: `/sign-in` without Google keys

Today the Google button crashes when `GOOGLE_CLIENT_ID`/`_SECRET` are missing (previews, local fake runs).
- Register the Google provider only when both keys are set. When not set, hide the Google button.
- When `testLoginEnabled()` is true, show dev-login buttons ("Sign in as admin", "Sign in as Sei") that use the existing
  `/api/test-login` route. Never rendered when it is false.
- Tests: page renders with no keys and test login off (no Google button, no dev buttons); with test login on, dev buttons shown;
  e2e smoke still green.

## Task 6: production guard for test login

- On server start (or in `testLoginEnabled`), if `VERCEL_ENV === "production"` and `E2E_LOGIN === "1"`, log an error and
  treat test login as off. Unit test.

## Check before merging

- `pnpm lint && pnpm typecheck && pnpm test && pnpm test:int && pnpm test:e2e` green; CI green.
- `vercel.json` crons unchanged (`calendar-sync` */5, `reminders` */15). Cron routes reject requests without
  `Authorization: Bearer $CRON_SECRET` (Vercel sends this header itself when `CRON_SECRET` is set).
- Approval-per-booking default stays off (approval emails and pending-expiry job not built).

## Later (not for this PR)

- 4 Dependabot PRs: `actions/checkout` and `pnpm/action-setup` bumps fail CI; find out why, fix or pin.
- Exclude `.claude/worktrees` from biome (local lint breaks).
- Email retry on Resend failure; "24 h" change cut-off wording hard-coded (should come from the rule value).
- Approval emails + pending-expiry job (needed before approval can be switched on).
