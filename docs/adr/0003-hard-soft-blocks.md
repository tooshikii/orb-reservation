# 0003 Hard and soft booking blocks, guarded by a partial constraint plus a stylist lock

Date: 2026-12-17 · Status: accepted · Handoff: `docs/handoff/owner-meeting-rules/HANDOFF.md` (sections 1, 2)

## Context

Long services let other bookings overlap their processing time (soft time), but only with the stylist's OK.
The old `no_overlap` constraint blocked every overlap. The handoff swaps it for
`no_hard_overlap ... WHERE (kind = 'hard')`. That protects hard time only, so it can't tell whether a new
booking needs approval. Example race: a cut at 11:30 is shown as instant. At the same moment a bleach is
booked at 10:00 whose soft part covers 11:30. Both inserts pass the constraint, and the cut is confirmed
over soft time without approval.

## Decision

- `booking_block.kind` is `hard` or `soft`. A normal service is one hard block. A long service is a hard
  opening block plus a soft block for the rest.
- `no_hard_overlap` (partial exclusion constraint) stays the last line against two hard blocks overlapping.
- Every online booking write takes `pg_advisory_xact_lock` per stylist. Inside the lock it re-reads the
  blocks and recomputes `instant` vs `needs_approval` with the pure slot function. If the result differs from
  what the client chose, it returns `slot_changed` and the UI reloads the times.
- Approval rule (decided while grilling this handoff, wider than availability.md rule 6): a new booking needs
  approval if its hard part overlaps soft time, or its soft part overlaps *any* hard time (another booking's
  or a Busy Google event).

## Considered options

- Accept the race: rare with one stylist, but it would silently skip the stylist's OK.
- A second constraint on soft blocks: soft over soft is allowed, so no exclusion rule fits.
- Serializable transactions: they retry the whole transaction and touch every write path. The lock is local
  to booking writes.

## Consequences

Online bookings for one stylist are serialised (a few ms each). Stylist writes (S6, S-08) never need approval,
so they rely on the constraint alone.
