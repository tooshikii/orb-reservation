# Availability (slot rules)

Updated 2026-12-16 (owner meeting): long services replace processing gaps, approval only for long-service
overlaps, Google Calendar is the source for event length, 12-week horizon. Build notes: `../owner-meeting-rules/HANDOFF.md`.

Implement as pure functions (no DB, no network) so they can be unit tested with a fixed "now".
Input: stylist hours, time off, salon closed dates, busy intervals (hard and soft, see below), the service,
the date range, now, config. Output: start times in `Europe/Berlin`, each marked `instant` or `needs_approval`.

## Hard and soft busy time

- **Hard** time can't be shared: a normal service (whole length), the opening of a long service, and any
  non-app busy event in the stylist's Google Calendar.
- **Soft** time is the rest of a long service after its opening. Another booking may overlap it, but then
  the stylist must approve it.

Example: bleach + tone at 10:00, 3 h, opening 60 min → hard 10:00 to 11:00, soft 11:00 to 13:00.
A 45 min cut at 11:30 is offered as `needs_approval`; at 10:30 it is not offered.

Busy intervals come from two places, and the slot function gets their union:
1. The app's `booking_block` rows (hard and soft), for confirmed and pending bookings.
2. Google Calendar, read per stylist (see `integrations.md`): app events at their **Google** start and end,
   split into hard/soft by the service's opening; other busy events as hard.

## A start time `t` is offered only if all of these hold

1. `t` is on the `SLOT_STEP_MINUTES` grid (from the start of each working range).
2. `t >= now + MIN_NOTICE_HOURS` and `t < now + HORIZON_WEEKS` (12 weeks).
3. The whole service, `t` to `t + duration`, sits inside one working range for that day
   (weekly hours, every-other-week rule applied, plus `extra` time off; minus `off` time off and salon closed dates).
   The last slot of the day only shows if the service ends by closing.
4. The new booking's **hard** part (whole service, or its opening if it is a long service) does not overlap any
   hard interval (plus `BUFFER_MINUTES`).
5. The new booking's **soft** part (long services only) may overlap anything.
6. Result: `needs_approval` if the new hard part overlaps any soft interval, or the new soft part overlaps a hard
   interval of another booking; otherwise `instant`.
7. Day with no working range (off, closed, or time off): "off" on C2. Day with ranges but no offered slot: "full".

## Long services

- Per service: `long_service` (bool) and `opening_min` (default 60, must be less than `duration_min`).
- No other change to the service model. The old gap fields go away (migration in the handoff).

## Stylist-added bookings (S6)

Same rules, with "Squeeze in at another time anyway": skips rules 1 to 3 and Google busy time, but never the
hard-overlap constraint on `booking_block`. Stylist-added bookings are always confirmed (no approval).

## Changes to hours and time off

Changing hours or adding time off never moves existing bookings. After saving, list any bookings that
now fall outside working time (S4, S5) so the stylist can move or cancel them.

## Next free

The "Next free" chip (C2, C2b) shows the earliest `instant` start time for the chosen service, searching from
now to the horizon. If there is none, the earliest `needs_approval` time, labelled as such. No hit: hide the chip.
Compute on the server with the same slot function, stop at the first hit.

## Time zones

Compute in `Europe/Berlin` wall time, store UTC. Working hours are wall-clock times, so they stay 10:00
across the March and October clock changes. Test both dates.
