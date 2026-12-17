# Open questions

Each item: the question, the default to build now, and where it is marked in specs (`OPEN OQ-xx`).
When answered, the item moves to `decisions.md` and the marks are removed.

| ID | Question | Build now (default) | Affects |
|---|---|---|---|
| OQ-03 | ~~Sync direction~~ Answered 2026-12-16 except start-time moves: app writes events; Google is the source for busy time and event length. Open: what a start time moved in Google means. | Start moved in Google: keep the booking time, treat Google time as busy, flag the booking on S1 ("Moved in Google: tell the client or move it here"). See `owner-meeting-rules/HANDOFF.md`. | integrations, S1 |
| OQ-04 | Hosting may move to AWS (Amplify + RDS PostgreSQL + SES) after a running-cost review | Decided for now: Vercel + Supabase (EU region) + Resend. Keep DB connection, email sending and deploy config behind small adapters so a move stays cheap. | deploy, email |
| OQ-05 | SVG logo | Use `design/logo/*.png`. | design |
| OQ-06 | Stylist photos | `wall` colour placeholder blocks. | design |
| OQ-07 | Services, prices, salon address, stylist Instagram handles | Seed data. | design, stories |
| OQ-12 | Production domain | Placeholder `orbplus.berlin` in mockups; read the host from config (`APP_URL`). Prefer a short domain: it is printed in full on the C4 ticket. | design C4, architecture |
| OQ-11 | Privacy notice text and data retention period | Placeholder `/privacy` page; store `privacy_notice_version` and `client.last_booking_at`; no automatic deletion in the trial. | stories, data model |
| OQ-14 | Special bookings (friends, past closing): straight into Google Calendar or through the app? | Both work for availability (Google events count as busy). Nothing to build; S6 "Squeeze in anyway" already allows times outside hours. Guidance for stylists, not code. | S6 |
| OQ-15 | Pending hold when the booking is soon | `pending_expires_at = min(created_at + PENDING_HOLD_HOURS, starts_at - PENDING_MIN_LEAD_HOURS)` with `PENDING_MIN_LEAD_HOURS = 2`. | availability, jobs |
| OQ-16 | Any-stylist booking (later): how services match across stylists | Not built in the trial. Add `stylist.priority` now only if the migration is cheap. | C-02, data model |
