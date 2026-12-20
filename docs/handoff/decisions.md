# Decisions log

Newest first. Format: date · decision · affects.

- 2026-12-18 · Migrations run automatically in the release workflow (`release.yml`) after Vercel's build is ready and before it promotes (Deployment Checks), with an encrypted `pg_dump` first. Replaces "run by hand from the laptop" (staging-prep). Destructive schema changes ship one release later (expand/contract, `contract-ok` label). · CI/CD, `docs/handoff/release-migrations/`, CLAUDE.md
- 2026-12-17 · Trial is email only: no WhatsApp until rollout (was OQ-13). Bookings that need approval require email. Do not build the WhatsApp adapter yet; keep `ClientMessagePort` so it can be added at rollout. · C3, integrations, privacy notice
- 2026-12-16 · Special cases (e.g. a booking running past closing time) are out of scope for the client site. Where nothing fits, C2 and C6 show a "Contact {stylist}" link (Instagram DM). · design C2/C6, stories C-03/C-07
- 2026-12-16 · Any-stylist booking (after the trial, with the full site): walk the salon's stylist priority list and assign the first stylist who is free for the chosen time. Not built in the trial. · stories C-02 (later), data model (`stylist.priority`)
- 2026-12-16 · Booking window: up to 12 weeks ahead (`HORIZON_WEEKS = 12`, was 8). · availability, config, C2b
- 2026-12-16 · Contact rule: a booking that needs approval requires WhatsApp or email; confirmations and the approval result go out on that channel. Instantly confirmed bookings still accept any one contact (Instagram, WhatsApp or email). Trial: email only (2026-12-17). · C3, data model (`client`), integrations
- 2026-12-16 · Length changes happen in Google Calendar: the stylist drags an app event longer or shorter and the app reads the new length as busy time. No clash handling in the app for those edits. Replaces "Calendar edits don't change bookings" for event length. · integrations, availability
- 2026-12-16 · Approval only for bookings that overlap the open part of a long service; everything else confirms instantly. Replaces the salon-wide `bookingApproval` switch (was OQ-01). · stories, availability, design C2/C3/C4/S1/A1
- 2026-12-16 · Long services (e.g. bleach): the first part (the "opening", default 60 min, set per service) is fully blocked; after it, other bookings may overlap (with approval). Replaces the processing-gap model (`gap_start_min`, `gap_length_min`; was OQ-02). · data model, availability, S2/S3
- 2026-12-10 · C4 "booked" is a screenshot ticket: one card holds service, stylist, date, time, price, address and the full manage link (wrapped, never cut) + QR code; "Screenshot this ticket" is the main call to action, calendar and email reminder are secondary. · design C4, stories C-05
- 2026-12-10 · `manage_token` becomes a 10-character Crockford base32 short code (about 50 bits), shown as `xxxxx-xxxxx`, with rate limiting on `/b/*`. Replaces the 128-bit token. · data model, routes, C4, emails
- 2026-12-10 · "Next free" is back: a chip on C2 and the first quick chip on C2b jump to the earliest free time and select it. Reverses the two "no next free" decisions below. · design C2/C2b, stories C-03, availability

- 2026-12-10 · Trial stylist is Sei; seed data uses Sei (slug `sei`). · seed data, tests
- 2026-12-10 · Double booking is blocked by a DB exclusion constraint on `booking_block`; a gap splits a booking into two blocks. On a lost race the client sees an error toast and picks again. · data model, stories
- 2026-12-10 · ~~The app ignores its own Google Calendar events when working out free times: events it writes are `transparent`, and only the stylist's other events count as busy.~~ (changed 2026-12-16: app events are read back for their length, see integrations) · integrations, availability
- 2026-12-10 · Trial language: English only. Keep all UI and email strings in one messages file; more languages are a later enhancement (was OQ-10). · all UI, email
- 2026-12-10 · ~~Processing gaps: any service whose busy time fits inside the gap may be booked there (was OQ-09).~~ (replaced 2026-12-16 by long services) · availability
- 2026-12-10 · Trial booking rules: 12 h minimum notice, book up to ~~8~~ 12 weeks ahead (changed 2026-12-16), free change or cancel until 24 h before (was OQ-08). · stories, availability
- 2026-12-10 · Start times on C2 every 30 minutes (`SLOT_STEP_MINUTES`). ~~No "next free" shortcut anywhere, including the month picker.~~ (reversed 2026-12-10, see above) · availability, design
- 2026-12-10 · Testing: Vitest unit tests for slot rules; integration tests against real PostgreSQL in Docker, a recording email driver, and MSW for the Google Calendar API; Playwright end-to-end with the fake calendar adapter, Mailpit for email, and a test-only login. Real Google and Resend only on preview deploys. Seed data and key test cases: architecture handoff (pending). · tests, CI
- 2026-12-10 · Ports and adapters from the start: Google Calendar and email each sit behind an app-owned interface with a real and a fake implementation, so tests and local dev never need live services. · architecture, tests
- 2026-12-10 · Hosting for the trial: Vercel + Supabase (EU region) + Resend. May move to AWS after a running-cost review (OQ-04). · deploy, email
- 2026-12-10 · Stack (framework and tools): Next.js, Tailwind CSS, Motion (installed, but the trial UI still has no animation, see design), zod, Drizzle ORM, Better Auth or Auth.js with Google sign-in for stylists, date-fns with time zones (store UTC, show Europe/Berlin), React Email, Vitest + Playwright, CI/CD in GitHub Actions. Hosting decided separately (see above). · all code
- 2026-12-10 · Avoiding vendor lock-in is parked until rollout; quick trial launch comes first. · architecture
- 2026-12-10 · ~~Booking approval is a config flag, default off (instant booking) until OQ-01 is answered.~~ (replaced 2026-12-16: approval only for long-service overlaps) · stories, architecture, design (S1/C4)
- 2026-12-09 · Trial UI is "Orb+ Flash": minimal, no animation, no signature UX features (see design "Do not build in the trial"). · design
- 2026-12-09 · Fonts: Unbounded 800 (display) + JetBrains Mono 400/700 (body). · design
- 2026-12-09 · Each stylist picks one of 6 accent colours; accent is a fill behind ink text with an ink outline only. · design, data model (stylist.accent)
- 2026-12-09 · Client flow after choosing a service is 2 steps: pick a time, then details. ~~No "next free time" shortcut.~~ (reversed 2026-12-10) · design, stories
- 2026-12-09 · Client channel: Instagram (each stylist has an own account, salon has a main account) + optional email reminders. ~~WhatsApp is a later enhancement, not in trial.~~ (changed 2026-12-16: WhatsApp is a client contact option, see contact rule and OQ-13) · stories, architecture
- 2026-12-09 · Fixed chairs: no shared-chair overlap logic in the trial. · architecture
- 2026-12-09 · Processing-time overlap is in the trial. ~~Gap lengths per service are OQ-02.~~ (2026-12-16: long services with a blocked opening instead) · architecture, design (S3)
- 2026-12-09 · Each stylist has an own Google Calendar. · architecture
- 2026-12-09 · Trial scope: 1 stylist + 1 admin, then 5-6 stylists. Stylist page has photo + own services. · stories
- 2026-12-09 · Collect minimum client data (name + Instagram handle or email; 2026-12-16: or WhatsApp number). Short privacy notice in trial. · stories, architecture
- 2026-12-09 · Bot / fake-booking protection is required before full launch, not in the trial. · architecture
- 2026-12-09 · Marketing messages are out of scope. · all
