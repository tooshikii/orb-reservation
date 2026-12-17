# Testing

Everything except the preview deploy runs on a laptop with no Google or Resend account.

## Layers

| Layer | Proves | Database | Email | Google Calendar and sign-in | Local |
|---|---|---|---|---|---|
| Unit (Vitest) | Slot rules give the right free times | none (pure functions) | none | none | yes |
| Integration (Vitest) | Save, change, cancel a booking; calls to Google and email | real PostgreSQL in Docker (Supabase CLI or plain Postgres) | `RecordingEmail` | MSW answers Google Calendar HTTP calls | yes |
| Browser (Playwright) | Client books, changes, cancels at 390 px; stylist adds time off | same local DB, reset + seeded before each run | Mailpit (Docker); tests open it to click the change link | `FakeCalendar` via `CALENDAR_DRIVER=fake`; test-only login | yes |
| Preview deploy (CI) | Real services work together | Supabase test project | Resend test addresses (e.g. `delivered@resend.dev`) | Test Google account with its own calendar | no |

Use the fake calendar adapter, not MSW, in Playwright: MSW only catches server calls in the same process
as the Next.js server, which is fragile.

## Seed data (one script, used by every local and preview run)

- Stylist Sei (slug `sei`, accent `ice`), hours Tuesday to Saturday 10:00 to 19:00. One admin user.
- Services: fringe trim 20 min; cut 60 min; bleach + tone 3 h, long service with a 60 min opening (updated 2026-12-16).
- One week of time off and a few existing bookings (one with email, one handle-only).
- Placeholder prices, salon address and handles (`OPEN OQ-07`).
- Tests use a fixed "now".

## Key test cases

1. Two bookings can't overlap, including two clients taking the same slot at the same moment (DB refuses the second).
2. A short service fits inside a processing gap; a longer one doesn't.
3. A Google busy event and app time off both hide slots.
4. Free times stay right across the March and October clock changes.
5. The last slot of the day shows only if the whole service ends before closing.
6. Booking with only an Instagram handle sends no client email.
7. A reminder goes out only when the box was ticked, and only once.
8. Changing or cancelling after the cut-off is refused.
9. Change and cancel update or remove the Google Calendar event.
10. If a stylist's Google connection expires, bookings still save and the stylist is told to reconnect.

## Manual checks on real phones (trial)

- C4 inside Instagram on 1 iPhone + 1 Android: Google Calendar button works, "Apple / other" is hidden.
- Instagram (and TikTok) in-app browser detected correctly.
- `.ics` in the confirmation email opens in Apple Mail and Gmail.
- Per-client link pre-fills the Instagram handle on C3.
- A booking inside a processing gap, a Google busy event blocking a slot, time off, and every email.
