# ORB+ booking app

Booking app for a Berlin hair salon of freelance stylists. Clients book a stylist's services online
(usually from an Instagram link); stylists manage services, hours and time off; one admin.
Current phase: trial (POC) with 1 stylist + 1 admin.

## Read first

Specs live in `docs/handoff/`. Start at `docs/handoff/README.md` (index, reading order, status).

## Where things stand

No app code exists yet. The repo holds only the handoff docs, `.gitignore` and `.env.example`.

## First task

Scaffold the app with the stack in `docs/handoff/architecture/overview.md`, then follow the build order in
`docs/handoff/architecture/README.md`, starting with step 1 (data model, migrations, seed script) and step 2
(slot rules as pure functions with unit tests). Set up the CI workflow from `docs/handoff/architecture/ci-cd.md` early.

## Rules

- `docs/handoff/` is read-only. It is maintained outside this repo; do not edit it. Put your own notes elsewhere (e.g. `design/notes.md`).
- If a handoff conflicts with code, the handoff wins. If two handoffs conflict, check `docs/handoff/decisions.md` (newest entry wins), then ask.
- `OPEN OQ-xx` in a spec marks an unresolved question. Build the default given in `docs/handoff/open-questions.md`
  and keep it easy to change (config flag, seed data, adapter). `grep -rn "OPEN OQ-" docs/handoff` lists them all.
- Do not build anything a handoff lists under "Do not build in the trial".
- Mockups in `docs/handoff/design/mockups/` are visual reference, not production code. Styles come from tokens.
- Schema changes are **expand/contract**. A migration ships with code only if the **previous** release still works on
  the new schema: new tables, nullable or defaulted columns, indexes, constraints existing rows pass, data backfills.
  Why: Vercel keeps serving the previous release on the new schema until the smoke test passes, and Drizzle selects
  columns by name, so a dropped column breaks it at once.
  - Drops, renames and type changes are the **contract** step: a later PR labelled `contract-ok`, merged once the code
    that stopped using them is live. Rename = add new column, backfill, switch code; drop the old one in the contract PR.
  - When a feature needs a contract step, open that PR as a draft at once, titled `Contract: <what>`, and name it in
    the first PR's description.
  - Migrations on `main` are immutable: change the schema with a new migration.
