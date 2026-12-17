# Architecture handoff: ORB+ booking trial (POC)

Status: ready. Updated 2026-12-10.

One Next.js app owns all bookings. It writes each booking into the stylist's own Google Calendar,
reads their busy times to hide slots, and sends booking emails. Instagram is not connected to the app:
stylists paste their booking link into DMs and bios by hand.

## Files

| File | What it covers |
|---|---|
| `overview.md` | Components, stack, routes, ports and adapters, config |
| `data-model.md` | Tables, constraints, statuses |
| `availability.md` | Slot rules: hours, busy time, time off, long services (hard/soft time), approval, notice, horizon |
| `integrations.md` | Google Calendar, email, timed jobs, sign-in |
| `testing.md` | Test layers, seed data, key test cases |
| `ci-cd.md` | GitHub Actions pipeline and environments |

## Build order

1. Data model, migrations, seed script.
2. Slot rules as pure functions with unit tests.
3. Client booking flow (C1 to C4), change and cancel (C6, C7).
4. Google Calendar adapter (write events, read busy times).
5. Email adapter and templates, reminder job.
6. Stylist screens (S1 to S6), then admin (A1).
