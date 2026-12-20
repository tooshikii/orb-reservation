# Handoff index

Technical specs for building the ORB+ booking app. Read-only for the build.

## Reading order

1. `decisions.md`: what has been decided, newest first.
2. `open-questions.md`: what is not decided yet and the default to build meanwhile.
3. `stories/`: who does what in the trial, acceptance criteria, in/out of trial.
4. `architecture/`: flows, data model, email and calendar logic, stack.
5. `design/HANDOFF.md`: UI spec, tokens, components, mockups.

## Status

| Handoff | Status | Updated |
|---|---|---|
| design/ (Orb+ Flash UI) | ready | 2026-12-10 |
| architecture/ | ready | 2026-12-10 |
| stories/ | ready | 2026-12-10 |
| staging-prep/ (staging release prep tasks) | ready | 2026-12-13 |
| db-connections/ (DB connections exhaust Supabase pool; idle_timeout) | ready | 2026-12-13 |
| loading-and-optimistic/ (ORB loader, page transitions, optimistic updates) | draft (prototype first) | 2026-12-13 |
| gcal-list-fix/ (Google event list returns 400; fix filter, log Google error body) | built | 2026-12-14 |
| owner-meeting-rules/ (long services, approval per booking, Google length, email contact, 12 weeks) | built | 2026-12-17 |
| error-handling-monitoring/ (timeouts, error pages, submit_key, Sentry, health check, job heartbeats; fits ADR 0002) | ready | 2026-12-15 |
| teaser/ (home page `/`: big hopping Orb+ logotype from loader F, "Something fun is coming.", tap jump + cheeky lines) | ready | 2026-12-15 |
| release-migrations/ (migrations run in a release job before Vercel promotes; backup, PR migration checks, expand/contract rule) | ready | 2026-12-18 |

## Latest changes to build (2026-12-10)

1. "Next free" chip on C2 and C2b: `design/HANDOFF.md` (component 14, design overrides), `stories/stories.md` C-03,
   `architecture/availability.md` "Next free", mockups `C2-pick-time`, `C2b-pick-date`.
2. C4 booked screen becomes a screenshot ticket: `design/HANDOFF.md` "C4 booked ticket", `stories/stories.md` C-05,
   mockup `C4-booked`. Replaces the copy-link box on C4.
3. Spec change: `manage_token` becomes a 10-character short code with rate limiting: `architecture/data-model.md`
   "Manage token". Existing bookings in dev can be reseeded. Production domain is `OPEN OQ-12`.

Status values: `ready` (build from it), `draft` (may change, ask before big work), `pending` (not written yet).
