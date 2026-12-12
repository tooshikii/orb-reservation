# Decisions log

Newest first. Format: date · decision · affects.

- 2026-12-10 · C4 "booked" is a screenshot ticket: one card holds service, stylist, date, time, price, address and the full manage link (wrapped, never cut) + QR code; "Screenshot this ticket" is the main call to action, calendar and email reminder are secondary. · design C4, stories C-05
- 2026-12-10 · `manage_token` becomes a 10-character Crockford base32 short code (about 50 bits), shown as `xxxxx-xxxxx`, with rate limiting on `/b/*`. Replaces the 128-bit token. · data model, routes, C4, emails
- 2026-12-10 · "Next free" is back: a chip on C2 and the first quick chip on C2b jump to the earliest free time and select it. Reverses the two "no next free" decisions below. · design C2/C2b, stories C-03, availability

- 2026-12-10 · Trial stylist is Sei; seed data uses Sei (slug `sei`). · seed data, tests
- 2026-12-10 · Double booking is blocked by a DB exclusion constraint on `booking_block`; a gap splits a booking into two blocks. On a lost race the client sees an error toast and picks again. · data model, stories
- 2026-12-10 · The app ignores its own Google Calendar events when working out free times: events it writes are `transparent`, and only the stylist's other events count as busy. · integrations, availability
- 2026-12-10 · Trial language: English only. Keep all UI and email strings in one messages file; more languages are a later enhancement (was OQ-10). · all UI, email
- 2026-12-10 · Processing gaps: any service whose busy time fits inside the gap may be booked there (was OQ-09). · availability
- 2026-12-10 · Trial booking rules: 12 h minimum notice, book up to 8 weeks ahead, free change or cancel until 24 h before (was OQ-08). · stories, availability
- 2026-12-10 · Start times on C2 every 30 minutes (`SLOT_STEP_MINUTES`). ~~No "next free" shortcut anywhere, including the month picker.~~ (reversed 2026-12-10, see above) · availability, design
- 2026-12-10 · Testing: Vitest unit tests for slot rules; integration tests against real PostgreSQL in Docker, a recording email driver, and MSW for the Google Calendar API; Playwright end-to-end with the fake calendar adapter, Mailpit for email, and a test-only login. Real Google and Resend only on preview deploys. Seed data and key test cases: architecture handoff (pending). · tests, CI
- 2026-12-10 · Ports and adapters from the start: Google Calendar and email each sit behind an app-owned interface with a real and a fake implementation, so tests and local dev never need live services. · architecture, tests
- 2026-12-10 · Hosting for the trial: Vercel + Supabase (EU region) + Resend. May move to AWS after a running-cost review (OQ-04). · deploy, email
- 2026-12-10 · Stack (framework and tools): Next.js, Tailwind CSS, Motion (installed, but the trial UI still has no animation, see design), zod, Drizzle ORM, Better Auth or Auth.js with Google sign-in for stylists, date-fns with time zones (store UTC, show Europe/Berlin), React Email, Vitest + Playwright, CI/CD in GitHub Actions. Hosting decided separately (see above). · all code
- 2026-12-10 · Avoiding vendor lock-in is parked until rollout; quick trial launch comes first. · architecture
- 2026-12-10 · Booking approval is a config flag, default off (instant booking) until OQ-01 is answered. · stories, architecture, design (S1/C4)
- 2026-12-09 · Trial UI is "Orb+ Flash": minimal, no animation, no signature UX features (see design "Do not build in the trial"). · design
- 2026-12-09 · Fonts: Unbounded 800 (display) + JetBrains Mono 400/700 (body). · design
- 2026-12-09 · Each stylist picks one of 6 accent colours; accent is a fill behind ink text with an ink outline only. · design, data model (stylist.accent)
- 2026-12-09 · Client flow after choosing a service is 2 steps: pick a time, then details. ~~No "next free time" shortcut.~~ (reversed 2026-12-10) · design, stories
- 2026-12-09 · Client channel: Instagram (each stylist has an own account, salon has a main account) + optional email reminders. WhatsApp is a later enhancement, not in trial. · stories, architecture
- 2026-12-09 · Fixed chairs: no shared-chair overlap logic in the trial. · architecture
- 2026-12-09 · Processing-time overlap (book another client during a processing gap, e.g. bleach) is in the trial; gap lengths per service are OQ-02. · architecture, design (S3)
- 2026-12-09 · Each stylist has an own Google Calendar. · architecture
- 2026-12-09 · Trial scope: 1 stylist + 1 admin, then 5-6 stylists. Stylist page has photo + own services. · stories
- 2026-12-09 · Collect minimum client data (name + Instagram handle or email). Short privacy notice in trial. · stories, architecture
- 2026-12-09 · Bot / fake-booking protection is required before full launch, not in the trial. · architecture
- 2026-12-09 · Marketing messages are out of scope. · all
