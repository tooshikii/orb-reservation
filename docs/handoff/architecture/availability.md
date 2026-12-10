# Availability (slot rules)

Implement as pure functions (no DB, no network) so they can be unit tested with a fixed "now".
Input: stylist hours, time off, salon closed dates, existing booking blocks, Google busy intervals,
the service, the date range, now, config. Output: start times in `Europe/Berlin`.

## A start time `t` is offered only if all of these hold

1. `t` is on the `SLOT_STEP_MINUTES` grid (from the start of each working range).
2. `t >= now + MIN_NOTICE_HOURS` and `t < now + HORIZON_WEEKS`.
3. The whole service, `t` to `t + duration`, sits inside one working range for that day
   (weekly hours, every-other-week rule applied, plus `extra` time off; minus `off` time off and salon closed dates).
   The last slot of the day only shows if the service ends by closing.
4. The service's busy parts do not overlap any existing booking block (plus `BUFFER_MINUTES`) or any Google busy interval.
   - No gap: the busy part is `[t, t + duration)`.
   - With a gap: busy parts are `[t, t + gap_start)` and `[t + gap_start + gap_length, t + duration)`.
     The gap itself is free.
5. Day with no working range (off, closed, or time off): shown as "off" on C2. Day with ranges but no fitting slot: "full".

## Processing gaps

A service fits into another booking's gap if its own busy parts fit inside the free gap. Example:
bleach + tone 10:00, 2 h 30 min, gap 45 min starting at 1 h → gap 11:00 to 11:45; a 20 min fringe trim
can start at 11:00; a 60 min cut cannot. Any service whose busy time fits the gap may go in it (decided for the trial).

## Time zones

Compute in `Europe/Berlin` wall time, store UTC. Working hours are wall-clock times, so they stay 10:00
across the March and October clock changes. Test both dates.

## Stylist-added bookings (S6)

Same rules, with "Squeeze in at another time anyway": skips rules 1 to 3 and Google busy time,
but never the `booking_block` overlap constraint.

## Changes to hours and time off

Changing hours or adding time off never moves existing bookings. After saving, list any bookings that
now fall outside working time (S4, S5) so the stylist can move or cancel them.

## Next free

The "Next free" chip (C2, C2b) shows the earliest start time that passes every rule above for the chosen
service, searching from now to the booking horizon. Compute it on the server with the same slot function, stop at
the first hit, and return date + time. No hit up to the horizon: hide the chip.
