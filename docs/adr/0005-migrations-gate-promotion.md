# 0005 Migrations run before Vercel promotes; schema changes expand first

Date: 2026-12-20 · Status: accepted · Handoff: `docs/handoff/release-migrations/HANDOFF.md`

## Context

On 2026-12-18 PR #13 merged and Vercel promoted at once. The new code read `stylist.priority` before migration
0007 existed, and every stylist page failed for about 40 min until migrations were run by hand. Supabase Free has
no backups and one database (no staging). Branch protection is not available (GitHub Free, private repo).

Options: migrate in Vercel's build (runs for previews too, can't hold promotion on a smoke test), migrate on push
to `main` in Actions (races Vercel's promotion), or let Vercel hold the deployment and gate it on a check.

## Decision

- Vercel builds and holds the production deployment. `release.yml` runs on `vercel.deployment.ready`, backs up,
  migrates and smoke-tests the held URL, and reports `Vercel - orb-reservation: release`. Vercel Deployment
  Checks promote only on success.
- No migration without an encrypted backup (`pg_dump | age`, GitHub artifact, 14 days).
- Releases only expand the schema. Drops, renames, type changes and new NOT NULLs ship one release later, in their
  own PR labelled `contract-ok`. CI enforces it on new migration files and never allows editing an applied one.

## Consequences

- The old deployment keeps serving while the new schema is in place, until the smoke test passes. This is safe only
  because of expand/contract; the rule is what makes the gate safe.
- Destructive changes need two PRs and two releases.
- Force Promote skips the gate; migrations must then be run by hand (`docs/release.md`).
- Backups live in GitHub artifacts for 14 days; the private age key is kept offline.
