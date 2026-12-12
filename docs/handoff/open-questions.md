# Open questions

Each item: the question, the default to build now, and where it is marked in specs (`OPEN OQ-xx`).
When answered, the item moves to `decisions.md` and the marks are removed.

| ID | Question | Build now (default) | Affects |
|---|---|---|---|
| OQ-01 | Does each booking need stylist approval? | Config flag `bookingApproval`, default off (instant). Approval path built behind the flag. | stories, architecture, design S1/C4 |
| OQ-02 | Processing-gap lengths per service | Per-service fields (gap start, gap length) editable on S3; seed with placeholder values. | architecture, design S3 |
| OQ-03 | Sync app with Google Calendar, and which direction? | Write booking events to the stylist's calendar and read free/busy to block slots, all behind `CalendarPort` so it can become one-way or off. See `architecture/integrations.md`. | architecture |
| OQ-04 | Hosting may move to AWS (Amplify + RDS PostgreSQL + SES) after a running-cost review | Decided for now: Vercel + Supabase (EU region) + Resend. Keep DB connection, email sending and deploy config behind small adapters so a move stays cheap. | deploy, email |
| OQ-05 | SVG logo | Use `design/logo/*.png`. | design |
| OQ-06 | Stylist photos | `wall` colour placeholder blocks. | design |
| OQ-07 | Services, prices, salon address, stylist Instagram handles | Seed data. | design, stories |
| OQ-12 | Production domain | Placeholder `orbplus.berlin` in mockups; read the host from config (`APP_URL`). Prefer a short domain: it is printed in full on the C4 ticket. | design C4, architecture |
| OQ-11 | Privacy notice text and data retention period | Placeholder `/privacy` page; store `privacy_notice_version` and `client.last_booking_at`; no automatic deletion in the trial. | stories, data model |
