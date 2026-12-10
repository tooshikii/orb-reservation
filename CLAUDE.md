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
