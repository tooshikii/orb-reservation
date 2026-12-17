# 0004 Google Calendar owns event length; re-pushes keep it

Date: 2026-12-17 · Status: accepted · Handoff: `docs/handoff/owner-meeting-rules/HANDOFF.md` (section 3)

## Context

Stylists change a booking's length by dragging its event in Google. The app reads the length back as busy
time, but `booking.ends_at` and `booking_block` stay at the service length. The app re-writes the event on
every change it makes, for example when the stylist accepts a pending booking (the `Pending:` prefix goes).
A plain re-write would reset the length the stylist dragged.

## Decision

- Busy time is read with `events.list`, not free/busy. The fields mask has no title or description.
- `calendar-sync` stores the last Google times in `booking.calendar_starts_at` / `calendar_ends_at`.
- A re-push keeps the Google length while the app time is unchanged: it writes
  `end = starts_at + (calendar_ends_at - calendar_starts_at)`. When the app moves the booking, the stored
  Google times are cleared and the event goes back to the service length.
- A moved start in Google never changes the booking (`OPEN OQ-03` default). It sets `calendar_moved`, which
  S1 shows. The next re-push moves the event back to the app time.
- Busy events come back from the port without kind. The server splits app events into hard/soft from the
  booking's service, and ignores events whose booking is cancelled. An unknown `orbBookingId` counts as hard.

## Consequences

Two sources make up busy time (`booking_block` plus Google), and availability uses their union.
`booking_block` is never rewritten from Google, so a Google edit can't trip the constraint.
