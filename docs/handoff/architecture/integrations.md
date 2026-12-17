# Integrations

## Sign-in (stylists and admin)

- Google sign-in through Better Auth or Auth.js; users live in the app DB.
- The same Google consent grants calendar access. Scopes: `openid email profile`,
  `https://www.googleapis.com/auth/calendar.events`, `https://www.googleapis.com/auth/calendar.freebusy`.
  Request offline access; store the refresh token encrypted (`stylist.google_refresh_token`).
- Accounts are set up by the admin (A1 "Invite" creates a stylist with an email); the stylist signs in with
  that Google account. No self sign-up. Clients never sign in.
- Test-only login (email, no Google) for Playwright, enabled only when `NODE_ENV=test` or `E2E_LOGIN=1`; must be off in production.

## Google Calendar (`CalendarPort`)

Updated 2026-12-16: Google owns event length; busy time is read with an event list, not free/busy.
Details and build order: `../owner-meeting-rules/HANDOFF.md` section 3. Start-time moves in Google: `OPEN OQ-03`.

- **Write:** each booking creates, updates or deletes an event in the stylist's own calendar within 1 minute.
  Event: title `{service} · {client name}`, time = whole booking (`starts_at` to `ends_at`), description with
  the note and the client's contact. Set the app's booking id in `extendedProperties.private.orbBookingId`.
  App events are opaque (busy); the app recognises its own events by `orbBookingId`.
  Pending bookings (need approval) get the title prefix `Pending:`.
- **Read:** `getBusy` lists events for the date range (fields mask without titles). Other events block slots as hard
  time unless transparent, cancelled or declined. App events count at their Google start and end, split hard/soft by the
  service's opening. Titles and details are never requested or stored. Cache per stylist for up to 5 minutes; fresh read on submit.
- **Length edits in Google count:** a stylist stretching or shortening an app event changes busy time, with no clash
  check. Deleting an app event does not cancel the booking (`calendar-sync` re-creates it). A moved start sets
  `calendar_moved` and shows on S1 (`OPEN OQ-03`).
- **Failures:** a booking always saves even if Google fails. Set `gcal_sync = pending|failed`, retry in the
  `calendar-sync` job. On an auth error set `calendar_status = needs_reconnect`, show a reconnect banner on S1
  and email the stylist once.

## Client messages (`ClientMessagePort`: email, WhatsApp)

Added 2026-12-16: each client message goes on the booking's `contact_channel`. Trial: email adapter only (decided 2026-12-17). WhatsApp adapter (Cloud API,
utility templates) comes at rollout; see `../owner-meeting-rules/HANDOFF.md` section 4.
Instagram-only bookings get no automatic messages. The email rules below also apply to WhatsApp (same types, same idempotency key).

## Email (`EmailPort`)

All emails come from one salon address, sender name `{Stylist} at ORB`. Templates in React Email, layout per
`docs/handoff/design/mockups/C5-email.*`. Every client email links the privacy notice.

| Email | To | When | Content |
|---|---|---|---|
| Confirmation | Client (if email) | Booking confirmed | Service, date, time, price, address + map link, directions, change/cancel link, `.ics` attachment, cut-off policy |
| Reminder | Client (if email and `reminder`) | `REMINDER_HOURS_BEFORE` before start | Same layout, subject `Tomorrow: {service} at {time}` |
| Changed | Client (if email) | Reschedule by client or stylist | New time, same layout |
| Cancelled | Client (if email) | Cancel by client or stylist | Short notice + link back to the stylist page |
| Stylist notice | Stylist | New, changed, cancelled booking | One line per event. Handle-only bookings say "no email given" |
| Request sent / approved / declined / expired | Client (email or WhatsApp, always given for these) | Booking needed approval | Short notice + manage link |

Send with an idempotency key `{bookingId}:{type}:{version}` so each email goes once. A bounced email
(Resend webhook) flags the booking on S1 so the stylist can DM the client.

## Timed jobs

Plain API routes protected by `CRON_SECRET`, called by Vercel Cron for now (any scheduler can call a URL).
All idempotent.

| Route | Every | Does |
|---|---|---|
| `/api/jobs/reminders` | 15 min | Sends due reminders, sets `reminder_sent_at` |
| `/api/jobs/calendar-sync` | 5 min | Retries `gcal_sync` pending/failed, re-creates missing events |
| `/api/jobs/expire-pending` | 15 min | Cancels `pending` bookings past `pending_expires_at` (reason `expired`), frees blocks, messages client |

## Instagram in-app browser

- Detect Instagram (and TikTok) in-app browsers by user agent. Inside them, hide the "Apple / other" calendar
  button on C4 and show only "Google Calendar"; the `.ics` file comes in the email instead.
- No Instagram API in the trial. The per-client link `/{stylistSlug}?ig={handle}` pre-fills the handle on C3.
