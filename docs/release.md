# Releasing to production

Spec: `docs/handoff/release-migrations/HANDOFF.md`. Why: `docs/adr/0005-migrations-gate-promotion.md`.

## Flow

1. A PR merges to `main`. Vercel builds it and **holds** the deployment (Deployment Checks).
2. Vercel sends `vercel.deployment.ready`. `.github/workflows/release.yml` runs on the deployed commit:
   1. `pnpm db:pending`: lists migrations not yet applied.
   2. If any: **backup** (`scripts/backup.sh`, age-encrypted `pg_dump`), uploaded as artifact
      `db-backup-<short sha>-<UTC time>`, kept 14 days. No backup, no migration.
   3. If any: **migrate** (`pnpm db:migrate`). All pending files in one transaction. A lock wait over 5 s or a
      statement over 60 s fails and rolls back.
   4. **Smoke test** the held deployment URL (`scripts/smoke.sh`): `/sei` shows Sei, `/api/health` once it exists.
3. The job reports `Vercel - orb-reservation: release`. On success Vercel promotes; on failure it does not.

A nightly backup also runs at 03:00 UTC (`backup-nightly.yml`), same format, kept 14 days.

Two merges in quick succession: the release job runs one at a time. A newer release waiting in the queue replaces
an older waiting one; the newer one applies all pending migrations, so nothing is skipped. The replaced
deployment stays unpromoted.

## When it fails

A failure opens one issue `Release failed: <short sha>` (label `release-failed`) with the step and run URL.

| Failed step | Database | Live site |
|---|---|---|
| pending, backup, upload | unchanged | old version, old schema |
| migrate | rolled back, unchanged | old version, old schema |
| smoke test (after migrate) | new schema | old version on the new schema: safe, because releases only expand (CLAUDE.md, expand/contract) |

Fix forward with a new PR, or re-run (below) if the cause was outside the code (pooler down, lock held).

## Re-run

- **Same deployment, after a transient failure:** on the failed run in GitHub Actions, "Re-run jobs". It keeps
  Vercel's payload, so it smoke-tests the held deployment and updates the Vercel check.
- **By hand for a commit** (`workflow_dispatch`, input `sha`): Actions, Release, "Run workflow". This backs up and
  migrates, then smoke-tests the **production domain**. It does **not** update the Vercel check (the status
  action ignores manual runs). Use it after a Force Promote, or to apply migrations without a deploy.

## Force Promote (emergency)

Vercel, Deployments, the held deployment, "Promote" / "Force Promote". This skips the check. Migrations still
have to run: start the Release workflow by hand with that commit's SHA, or use the laptop fallback.

## Restore a backup

Restore into a scratch database first, check it, then into production only if you must.

```bash
gh run download <run-id> -n db-backup-<short sha>-<time>   # or download from the run page
age -d -i ~/path/to/backup-key.txt db-backup-....dump.age > backup.dump
createdb scratch_restore                                     # local Docker Postgres
pg_restore --clean --if-exists --no-owner -d postgres://orb:orb@localhost:5432/scratch_restore backup.dump
# Check it. Then, only if needed, against production (session pooler, port 5432):
pg_restore --clean --if-exists --no-owner -d "$MIGRATE_DATABASE_URL" backup.dump
rm backup.dump
```

Use `pg_restore` of the same major version as the server. The private age key is kept offline; never commit it.

## Laptop fallback

When GitHub Actions is down. Session pooler URL (port 5432, not 6543), never committed:

```bash
BACKUP_DATABASE_URL="$URL" BACKUP_AGE_RECIPIENT="age1..." scripts/backup.sh ./db-backup-manual.dump.age
DATABASE_URL="$URL" pnpm db:pending
DATABASE_URL="$URL" pnpm db:migrate
```

`backup.sh` needs `psql`, `pg_dump` of the server's major version, and `age` on the PATH (on Linux it installs
them). Then promote in Vercel.

## PR checks for migrations

CI job `migrations` (`.github/workflows/ci.yml`), on PRs:

- A PR that changes `drizzle/` gets label `db-migration`; new statements are listed in the job summary.
- Editing, deleting or renaming an existing migration always fails. Add a new one.
- Destructive statements fail until the PR has label `contract-ok` (rules in `scripts/check-migrations.ts`).
- `pnpm db:generate` must produce no diff: schema and migrations in step.
- Upgrade test: base migrations + demo seed, then the PR's migrations, then the booking/block integration tests
  on that database (`TEST_DB_KEEP=1`).

Run locally: `pnpm db:check-migrations origin/main`.

## One-time setup (by hand)

See "Manual setup" in the handoff: GitHub environment `production` (secret `MIGRATE_DATABASE_URL`, variable
`BACKUP_AGE_RECIPIENT`, optional secret `VERCEL_AUTOMATION_BYPASS_SECRET`), and the Vercel Deployment Check
`Vercel - orb-reservation: release`. First run: merge a PR with no migration and check that Vercel promotes.
