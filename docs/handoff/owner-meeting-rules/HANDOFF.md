# Handoff: owner meeting rules (long services, approval, Google length, contact, 12 weeks)

Status: ready · Updated 2026-12-17
Depends on: trial build on main; `gcal-list-fix/` (the Google event list must work first)
Specs changed with this handoff: `decisions.md` (2026-12-16 entries), `open-questions.md` (OQ-01/02 closed, OQ-03 narrowed,
OQ-13 to OQ-16 new), `architecture/availability.md` (rewritten), `architecture/integrations.md`, `architecture/data-model.md`,
`architecture/overview.md` (config), `stories/`.

## What changes, in short

1. **Long services** replace processing gaps. The opening (default 60 min, per service) is hard busy; the rest is soft.
2. **Approval** is per booking, not a salon switch: only a booking whose hard part overlaps soft time (or whose soft
   part overlaps another booking's hard time) becomes `pending`. Everything else confirms instantly.
3. **Google Calendar owns event length.** A stylist drags an app event longer/shorter in Google; the app reads it back as
   busy time. No clash handling for those edits.
4. **Contact rule:** a booking that needs approval requires WhatsApp or email. Instant bookings accept any one contact
   (Instagram, WhatsApp, email). Client messages go out on the channel given.
5. **Horizon** 12 weeks.
6. **"Contact {stylist}" link** where nothing fits (C2, C2b) and after the change cut-off (C6).
7. Later, not in this build: any-stylist booking by priority list (`OPEN OQ-16`).

Build in this order: 1 → 2 → 3 → 5/6 → 4.

**Trial is email only (decided 2026-12-17).** In section 4 build only `ClientMessagePort` with the email adapter, and the
C3 rule "approval time requires email". Skip the WhatsApp adapter, its env vars, the phone field and the
`whatsapp_*` columns until rollout; the WhatsApp parts below are kept as the rollout plan.

## 1. Data model

```
service:  + long_service bool not null default false
          + opening_min  int  null            -- required when long_service; 15..duration_min-15; default 60 in the form
          - gap_start_min, - gap_length_min   -- drop after migrating
booking_block: + kind text not null check (kind in ('hard','soft'))
booking:  + needs_approval bool not null default false     -- set at booking time, for reporting
          + calendar_starts_at, calendar_ends_at timestamptz null   -- last times read from Google (see 3)
          + calendar_moved bool not null default false     -- Google start differs from starts_at (OQ-03 default)
          + contact_channel text not null check (contact_channel in ('instagram','whatsapp','email'))
client:   + whatsapp_e164 text null, + whatsapp_opt_in_at timestamptz null
          CHECK (email is not null or instagram_handle is not null or whatsapp_e164 is not null)
salon:    - booking_approval   -- drop; A1 switch goes away
stylist:  + priority int null  -- optional now, used by any-stylist later (OQ-16)
```

Migration for existing services: a service with a gap becomes `long_service = true`, `opening_min = gap_start_min`.
Existing bookings: rebuild blocks (one hard block, or hard opening + soft rest). Staging data may also be reseeded.

Double-booking guard becomes a partial exclusion constraint, so only hard time is protected:

```sql
ALTER TABLE booking_block DROP CONSTRAINT no_overlap;
ALTER TABLE booking_block
  ADD CONSTRAINT no_hard_overlap EXCLUDE USING gist (stylist_id WITH =, during WITH &&) WHERE (kind = 'hard');
```

Blocks per booking: normal service → 1 hard `[start, end)`. Long service → hard `[start, start+opening)` + soft
`[start+opening, end)`.

## 2. Approval per booking

- Slot function returns each time as `instant` or `needs_approval` (rules in `architecture/availability.md`).
- On submit, recompute for that one time with fresh Google data (skip the 5-min cache). If the result changed
  (e.g. instant → needs_approval, or gone), return "slot changed" and the UI reloads times with a toast.
- `needs_approval` → `status = pending`, blocks inserted (it holds the time), Google event title prefix `Pending:`.
  `pending_expires_at = min(created_at + PENDING_HOLD_HOURS, starts_at - PENDING_MIN_LEAD_HOURS)` (`OPEN OQ-15`).
- Stylist accepts/declines on S1 "Waiting for you" (already built behind the old flag; remove the flag check).
  Client is told on their channel: request sent, approved, declined, expired.
- Stylist-added bookings (S6) never need approval.
- Remove `bookingApproval` from config, A1 and every flag check. Keep the `expire-pending` job always on.

UI:
- C2/C2b: `needs_approval` times show a small mark (outline dot + "ask" label) and a legend line
  "Marked times need {stylist}'s OK. You'll hear back within 24 h." Use existing components; no new mockup.
- C3: if the chosen time needs approval and the contact switch is on Instagram, show the switch with WhatsApp/Email only
  and the line "This time needs {stylist}'s OK, so we need a way to reach you."
- C4: approval case uses the existing "Request sent" ticket variant (`design/HANDOFF.md`).

## 3. Google Calendar as the source for length

Replace free/busy with an event list read (same `calendar.events` scope, no new consent):

- `CalendarPort.getBusy(stylistId, from, to)` returns `{ start, end, kind, bookingId? }[]`.
- Google adapter: `events.list` on the stylist calendar, `singleEvents=true`, `timeMin/timeMax`, and
  `fields=items(id,start,end,status,transparency,attendees(self,responseStatus),extendedProperties/private/orbBookingId),nextPageToken`.
  Never request or store titles or descriptions.
- Non-app events: count as hard busy unless `transparency = transparent`, `status = cancelled`, or the stylist's own
  `responseStatus = declined`. All-day events follow the same rule (Google defaults them to transparent).
- App events (have `orbBookingId`): use the Google start/end. Hard/soft split from the booking's service
  (`opening_min` from the Google start). Write app events as **opaque** from now on (colleagues see them as busy);
  the app identifies its own events by `orbBookingId`, not by transparency.
- During a reschedule, exclude the booking's own event from busy time.
- Cache per stylist for up to 5 minutes (as now). Fresh read on submit (see 2).
- `calendar-sync` job (every 5 min): for each app event in the next `HORIZON_WEEKS`, store `calendar_starts_at`,
  `calendar_ends_at`. If only the end differs from the booking, that is a length change: store it, nothing else
  (no client message, no clash check). If the start differs, set `calendar_moved = true` and show it on S1:
  "Moved in Google. Tell {client} or move it here." (`OPEN OQ-03` default). The booking time and manage page
  keep the app time until the stylist moves it in the app.
- `booking_block` rows are not rewritten from Google edits (Google busy already covers the new length, and
  rewriting could trip the constraint). Availability uses the union of both sources.
- Deleting an app event in Google still does not cancel the booking (unchanged); the sync job re-creates it.

## 4. Contact and messages

- Trial: C3 contact switch stays Instagram / Email; an approval time shows Email only.
- Rollout: C3 contact switch Instagram / WhatsApp / Email.
  WhatsApp: one phone field, default country +49, store E.164, browser autofill `tel`.
  Consent line under the field, ticked by choosing WhatsApp: "We'll send your booking messages on WhatsApp."
  Store `whatsapp_opt_in_at` and the privacy notice version.
- `EmailPort` stays. Add `ClientMessagePort` in front of it: `notify(booking, type)` picks the channel from
  `booking.contact_channel` and calls the email or WhatsApp adapter. Types: confirmation, reminder, changed,
  cancelled, request_sent, approved, declined, expired. Instagram-only bookings get no automatic message (unchanged).
- WhatsApp adapter: Meta WhatsApp Cloud API direct (no reseller), utility templates only, one template per type,
  English, variables for service, date, time, stylist, manage link. Idempotency key as for email.
  Fake adapter `RecordingWhatsApp` for tests; `WHATSAPP_DRIVER=cloud|recording`.
  Env: `WHATSAPP_ENABLED`, `WHATSAPP_DRIVER`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_WEBHOOK_SECRET`.
  Delivery failure webhook flags the booking on S1 like a bounced email.
- Reminder: WhatsApp clients get it by default (opt-in covers it); email clients keep the tick box.
- Stylist notices stay email.

## 5. Horizon and contact link

- `HORIZON_WEEKS = 12`; C2b greys out months past it.
- "Nothing fits? Contact {name}" on C2/C2b, and on C6 after the cut-off, links to the stylist's Instagram DMs
  (`https://ig.me/m/{handle}`). Copy only; no special-case booking logic.

## Tests to add

- Slot function: long service hard/soft split; cut inside soft → `needs_approval`; cut inside opening → not offered;
  bleach whose soft part covers an existing cut → `needs_approval`; S6 never pending.
- Constraint: two soft blocks overlap OK; hard over soft OK; hard over hard fails.
- Google adapter (MSW): transparent, declined and cancelled events ignored; app event stretched by 30 min blocks
  the extra time; start moved sets `calendar_moved`; titles never requested.
- Pending expiry with booking 13 h ahead expires 2 h before start.
- C3: needs-approval time shows Email only.
- 12-week horizon at the boundary, across the March clock change.

## Not in this handoff

Any-stylist booking (`OPEN OQ-16`), Instagram messaging API, special-case bookings on the client site.
