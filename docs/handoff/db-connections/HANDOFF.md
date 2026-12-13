# Handoff: DB connections pile up and exhaust Supabase's pool (both pooler ports)

Fix before the Tuesday demo if possible (task 0 is small). Staging runs on the session pooler (5432) with Supabase pool size raised as a stopgap.

## Symptom (2026-12-13, main @ 05d4802, Vercel Production, region dub1, Supabase West EU)

- `DATABASE_URL` = Supavisor transaction pooler `…pooler.supabase.com:6543/postgres`.
- Every DB-reading route (`/me`, public `/sei`) hangs until Vercel's 300 s function timeout. No error logged.
- Supabase "Database Connections" during the hang: 13/60 connections, 0 active, 0 blocked, 0 idle-in-transaction.
  So the query never reaches Postgres; the client waits on its side.
- Same build with the session pooler (5432) works.
- Client options today (`src/db/clientOptions`): `prepare: false`, `max: VERCEL ? 1 : 5`.

## Update 2026-12-13 16:20 (likely root cause)

- Later the session pooler (5432) failed too: `write CONNECT_TIMEOUT aws-1-eu-west-1.pooler.supabase.com:5432` in Better Auth's session lookup.
- Supabase showed **15/60 connections = the Supavisor pool size (15, Nano default, shared by both pooler ports)**, mostly idle,
  some idle for 12+ min. Each warm Vercel instance keeps its postgres.js connection open forever (no `idle_timeout`), so
  instances + cron runs + laptop scripts fill the pool and new clients wait until they time out.
- Mitigation done in the dashboard: pool size raised. Code fix below is still needed.

## Task (priority order)

0. `clientOptions`: add `idle_timeout` (e.g. 20 s) and `connect_timeout` (e.g. 10 s), and consider `max_lifetime`, so idle
   Vercel instances hand their connection back. Unit test the options. Then retest on 6543 (transaction mode is the right
   mode for serverless once connections are released).


1. Reproduce locally against a Supavisor-style transaction pooler if possible (or a Supabase branch/test project), otherwise
   reason from postgres.js + Supavisor docs. Suspects, in order:
   - `max: 1` deadlock: a `db.transaction(...)` (or Better Auth adapter work) awaiting a query on `db` instead of `tx`,
     so the single connection is never released. Check all `db.transaction` call sites and the Better Auth drizzle adapter.
   - postgres.js features that need session state on a transaction pooler (e.g. `fetch_types` / type lookup at connect:
     set `fetch_types: false`), or `idle_timeout` / `max_lifetime` with Supavisor.
2. Fix with a failing test first where the cause is in our code (e.g. an integration test with `max: 1` that runs the
   affected flow and must finish within a timeout).
3. Add `connect_timeout` and a query timeout so a stuck connection fails fast with a logged error instead of hanging 300 s.
4. Document in `docs/handoff/architecture/` which pooler URL is expected and why.

## Check

- Integration tests green with `max: 1`.
- Deployed with `DATABASE_URL` on 6543: `/sei` and `/me` load; the calendar-sync cron returns 200.
