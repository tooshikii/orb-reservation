# Handoff: migrations as part of the release

Goal: a production deploy can never go live before its database migrations. Migrations run automatically, after a
backup, between "Vercel build ready" and "Vercel promotes to production". Migration PRs are flagged and checked in CI.
Destructive schema changes ship one release after the code stops using them (expand/contract).

Context: on 2026-12-18 PR #13 merged to `main`; Vercel promoted at once; the new code read `stylist.priority` before
0007 existed; every stylist page failed for about 40 min until migrations were run by hand. Today migrations run by
hand (`docs/handoff/staging-prep/HANDOFF.md`, "Migrations ... run by hand"). That rule is **replaced** by this handoff.

Facts this design relies on (checked in the repo):
- `src/db/migrate.ts` calls drizzle's `migrate()`. Drizzle applies **all pending migrations in one transaction** and
  records them in `drizzle.__drizzle_migrations` (`hash`, `created_at` = the journal's `when`). It takes no lock.
- One database: Supabase Free, session pooler on port 5432 (the transaction pooler 6543 hangs; see
  `docs/handoff/db-connections/`). No Supabase backups on Free.
- Vercel Pro, Git-connected, production branch `main`, production URL `https://orb-reservation.vercel.app`.
- CI: `.github/workflows/ci.yml` job `check` (Postgres 16 service, Mailpit). Line 66 TODO is what this handoff builds.

Rules: branch from `main`, tests first where code is testable, small commits, one PR for A to C and one for D is fine.
Never print or upload `MIGRATE_DATABASE_URL`, dump contents or client data. Every new script works locally against the
Docker Postgres.

## A. Release workflow (production)

### A1. Trigger and gating
- New workflow `.github/workflows/release.yml`.
- Triggers: `repository_dispatch` with `types: [vercel.deployment.ready]`, plus `workflow_dispatch` (input `sha`, for a
  manual re-run).
- Job `release` runs only when `github.event.client_payload.environment == 'production'` (or on `workflow_dispatch`).
- `concurrency: { group: release-production, cancel-in-progress: false }`.
- `environment: production` (GitHub environment holding the secrets, see "Manual setup").
- `permissions: contents: read, issues: write, statuses: write`.
- Check out the deployed commit: `ref: ${{ github.event.client_payload.git.sha }}` (or the `sha` input). Dispatch
  workflows otherwise run on `main`'s latest commit.
- Report the result on the deployed commit with `vercel/repository-dispatch/actions/status@v1`, name
  `Vercel - orb-reservation: release`. Vercel Deployment Checks are set to require this check, so Vercel holds the
  production deployment until it passes. Report failure too (`if: always()`).

### A2. Steps, in order
1. `pnpm install --frozen-lockfile`.
2. **Pending check:** new script `pnpm db:pending` (`src/db/pending.ts`): reads `drizzle/meta/_journal.json`, reads
   `max(created_at)` from `drizzle.__drizzle_migrations` (table missing = all pending), prints the pending tags and
   writes `count=<n>` to `$GITHUB_OUTPUT` when run in Actions. Exit 0 either way; exit 1 only on a connection error.
   Unit-test the journal/row comparison; integration-test against the test DB.
3. **Backup** (only when `count > 0`), see B.
4. **Migrate** (only when `count > 0`): `pnpm db:migrate` with `DATABASE_URL=${{ secrets.MIGRATE_DATABASE_URL }}`.
   Change `runMigrations()` so the migrate connection sets `lock_timeout=5s` and `statement_timeout=60s` (postgres.js
   `connection` option, migrate script only, not the app client). A lock timeout fails the run and rolls back.
5. **Smoke test** against the held deployment `github.event.client_payload.url` (not the production domain, which
   still serves the old version):
   - `GET /sei` returns 200 and contains the stylist name `Sei`.
   - `GET /api/health` returns 200 once that endpoint exists (error-handling-monitoring B3); skip while it 404s.
   - Send `x-vercel-protection-bypass: ${{ secrets.VERCEL_AUTOMATION_BYPASS_SECRET }}` when that secret is set
     (Deployment Protection on generated URLs). 3 tries, 10 s apart, 15 s timeout each.
   - Plain `curl` in a small script (`scripts/smoke.sh`), no Playwright, no booking writes.
6. **On failure** of any step: open a GitHub issue titled `Release failed: <short sha>` with the failed step name and
   the run URL (no logs, no data), label `release-failed`, using `GITHUB_TOKEN`. If an open issue with that title
   exists, comment instead. This is the alert: GitHub notifies the repo owner of new issues.
7. Job summary: pending tags, backup artifact name, migrate result, smoke result.

What happens on failure (document this in `docs/release.md`, C2):
- Migrate fails: the transaction rolls back, the check fails, Vercel does not promote; the old version keeps serving
  the old schema.
- Smoke fails after a successful migrate: Vercel does not promote; the old version serves the new schema, which is
  safe because releases only expand (D).
- Emergency bypass: Vercel "Force Promote" on the deployment.

### A3. Remove the TODO
- Delete the line 66 TODO in `ci.yml` ("migrate prod DB as its own step...") and point to `release.yml` in a comment.
  The preview TODO stays.

## B. Backup before migrating

- In the release job, before migrate, when `count > 0`.
- Install the PostgreSQL client matching the server's major version (query `SHOW server_version_num` first; PGDG apt
  repo). A mismatched older `pg_dump` refuses to dump.
- `pg_dump --format=custom --no-owner --no-privileges` over `MIGRATE_DATABASE_URL` (session pooler 5432), whole DB.
- Encrypt in the pipe with `age -r "$BACKUP_AGE_RECIPIENT"` (GitHub environment variable, public key). The plain dump
  never touches disk unencrypted and is never printed.
- Upload with `actions/upload-artifact@v4`, name `db-backup-<short sha>-<UTC yyyymmddThhmm>`, `retention-days: 14`.
- Fail the job (and so the release) if the dump or upload fails: no migration without a backup.
- Optional, same PR if small: `.github/workflows/backup-nightly.yml`, `schedule` daily 03:00 UTC + `workflow_dispatch`,
  same dump/encrypt/upload steps, retention 14 days, environment `production`. Opens a `backup-failed` issue on failure.

## C. PR checks for migrations

New job `migrations` in `ci.yml`, on `pull_request` only, beside `check`. Needs `pull-requests: write` for the label.

### C1. Flag and lint
- New script `pnpm db:check-migrations` (`scripts/check-migrations.ts`), input: base SHA. Lists `drizzle/*.sql` files
  added or changed versus the PR base.
  - Any changed file under `drizzle/`: add label `db-migration` to the PR (create the label if missing), and print every
    statement of the new files to the job summary.
  - **Editing an existing migration** (a file that exists on the base) fails, always. Applied migrations are immutable.
  - **Destructive statements** in new files fail unless the PR has label `contract-ok`: `DROP TABLE`, `DROP COLUMN`,
    `RENAME` (table or column), `ALTER COLUMN ... TYPE`, `ALTER COLUMN ... SET NOT NULL`, `DROP CONSTRAINT` of a
    `NOT NULL`/default, `TRUNCATE`, `DELETE FROM` without `WHERE`. Case-insensitive, ignore `--` comments. The failure
    message names the file, the statement and the rule: "Destructive change: ship it in its own PR after the code that
    stops using it is live, then add the contract-ok label."
  - Re-run on label changes: add `labeled` and `unlabeled` to the `pull_request` types.
  - Unit tests with sample SQL (0007 and 0008 from this repo must be flagged; 0001 to 0006 must pass or be listed).
- Schema in step: run `pnpm db:generate` and fail on `git diff --exit-code -- drizzle src/db/schema.ts` or new untracked
  files under `drizzle/`.

### C2. Upgrade test
- In the same job, when the PR changes `drizzle/`: on a fresh Postgres service DB, check out the PR base in a worktree,
  `pnpm install --frozen-lockfile` there, run its `pnpm db:migrate` and `pnpm db:seed` (`SEED_MODE` unset = demo data),
  then run the PR's `pnpm db:migrate` on the same DB, then the PR's integration tests that touch bookings and blocks.
- This catches data steps (like 0007's `UPDATE` and block rebuild) that the empty-DB step in `check` cannot.

### C3. Docs
- New `docs/release.md`: the release flow, what each failure means, how to re-run (`workflow_dispatch`), how to restore
  (download artifact, `age -d -i <key>`, `pg_restore --clean --if-exists --no-owner -d <url>`; restore into a scratch DB
  first), how to Force Promote, the laptop fallback (backup, then `pnpm db:migrate` against the session pooler).
- `README.md`: one line pointing to `docs/release.md`.

## D. Expand/contract rule

- Add to `CLAUDE.md` under "Rules":
  - A schema change ships in a release whose **previous** code still works on the new schema. Allowed with the code:
    new tables, nullable columns or columns with a default, indexes, constraints existing rows pass, data backfills.
  - Drops, renames and type changes go in a **later PR** (label `contract-ok`), merged only after the code that stopped
    using them is live. A rename = add new column, backfill, switch code, drop old in the later PR.
  - When a feature needs a contract step, open that PR as a draft right away titled `Contract: <what>` and say so in
    the first PR's description.
  - Never edit a migration that is on `main`.
- Drizzle selects columns by name, so a dropped column breaks the previous deployment immediately; this is why.

## Out of scope
Supabase Pro, PITR, branch protection (GitHub Free private repo), a separate staging DB, Vercel Rolling Releases,
Sentry and uptime monitors (in `docs/handoff/error-handling-monitoring/`; account setup is manual).

## Manual setup (done by hand outside the repo, after merge)
1. GitHub: Settings, Environments, `production`: secret `MIGRATE_DATABASE_URL` (session pooler URL, port 5432), variable
   `BACKUP_AGE_RECIPIENT` (age public key; private key kept offline), optional secret `VERCEL_AUTOMATION_BYPASS_SECRET`.
2. Vercel: project Settings, Build and Deployment, Deployment Checks, Add, GitHub: select
   `Vercel - orb-reservation: release`. Production auto-aliasing must stay on.
3. Vercel: if Deployment Protection covers generated URLs, create a Protection Bypass for Automation secret and store it
   as `VERCEL_AUTOMATION_BYPASS_SECRET` (step 1).
4. First run: merge a PR with no migration, check that the release job reports success and Vercel promotes.

## Acceptance
- A PR adding a `DROP COLUMN` migration fails `migrations` until labelled `contract-ok`; editing an existing migration
  always fails; a PR touching `drizzle/` gets the `db-migration` label.
- Upgrade test runs base migrations + demo seed, then the PR's migrations, and fails on a broken data step.
- After merge, the production deployment stays unpromoted until `Vercel - orb-reservation: release` passes.
- With pending migrations: an encrypted backup artifact exists for that run before the migrate step starts.
- Integration test: `runMigrations()` with a fixture migrations folder whose second pending file fails leaves the
  schema and `__drizzle_migrations` unchanged (give `runMigrations` an optional `migrationsFolder` argument for this).
  A lock held by another session makes it fail within about 5 s.
- A failed release opens one `Release failed: <sha>` issue.
- Existing CI stays green; `check` is unchanged except the removed TODO.
