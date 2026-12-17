# Data model

All times `timestamptz` in UTC. IDs are UUIDs unless noted. Collect the minimum client data:
name plus email, WhatsApp number or Instagram handle (approval bookings: email or WhatsApp). No other phone numbers, no health data.
Updated 2026-12-16: column changes in `../owner-meeting-rules/HANDOFF.md` section 1 win over this table.

| Table | Columns (main) | Notes |
|---|---|---|
| `user` | id, email, name, role (`stylist`, `admin`), auth tables from the auth library | A stylist can also be admin |
| `stylist` | id, user_id, slug (unique, URL name), display_name, instagram_handle, photo_url, accent (`ice`,`acid`,`bubble`,`tangerine`,`lilac`,`mint`; default `ice`), status (`draft`,`live`), google_calendar_id, google_refresh_token (encrypted), calendar_status (`connected`,`needs_reconnect`,`none`) | |
| `service` | id, stylist_id, name, description, price_cents, price_from (bool), duration_min, long_service (bool), opening_min (null), hidden (bool), sort_order | Long service: the first `opening_min` minutes are hard busy, the rest soft (others may overlap with approval) |
| `working_hours` | id, stylist_id, weekday (1-7), start_time, end_time, every_other_week (bool), anchor_date (null) | Several rows per weekday allowed (split shifts). `anchor_date` marks which weeks count for every-other-week |
| `time_off` | id, stylist_id, kind (`off`,`extra`), starts_at, ends_at, note | `extra` adds working time on a day |
| `salon` | id (single row), address, directions, closed_dates (date[]) | Closed dates block every stylist |
| `client` | id, name, email (null), instagram_handle (null), whatsapp_e164 (null), whatsapp_opt_in_at (null), last_booking_at | CHECK: at least one contact not null. Match returning clients on email or handle. Deletion is manual in the trial (`OPEN OQ-11`) |
| `booking` | id, stylist_id, service_id, client_id, starts_at, ends_at, status (`pending`,`confirmed`,`cancelled`), cancel_reason (`client`,`stylist`,`declined`,`expired`, null), source (`online`,`stylist`), reminder (bool), reminder_sent_at, note (max 500 chars), manage_token (unique, short code, see below), pending_expires_at, gcal_event_id, gcal_sync (`ok`,`pending`,`failed`), privacy_notice_version, created_at, updated_at | Price and service name are copied at booking time (`service_name`, `price_cents`) so later edits don't change old bookings |
| `booking_block` | id, booking_id, stylist_id, during (`tstzrange`), kind (`hard`,`soft`) | One hard row per normal booking; a long service has a hard opening row and a soft row for the rest |

## Double-booking guard

Enforce no overlap in the database, not only in code:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE booking_block
  ADD CONSTRAINT no_hard_overlap EXCLUDE USING gist (stylist_id WITH =, during WITH &&) WHERE (kind = 'hard');
```

Insert the booking and its blocks in one transaction. When two clients take the same slot at once,
the second insert fails on the constraint; return a "slot taken" error; the UI shows an error toast and reloads free times (C-03).
Cancel deletes the blocks. Reschedule deletes old blocks and inserts new ones in one transaction.
`pending` bookings keep their blocks (they hold the slot).

## Manage token

Changed 2026-12-10 (was: random, at least 128 bits). The link must be short enough to read in a screenshot (C4).

- `manage_token` is a 10-character code from a CSPRNG, Crockford base32 in lowercase
  (`0123456789abcdefghjkmnpqrstvwxyz`, about 50 bits). Stored without hyphen; unique index; on a collision, draw again.
- Shown as `xxxxx-xxxxx` (hyphen after 5): `{host}/b/k7m2q-x9prt`.
- `/b/{code}` accepts the code with or without the hyphen, in any case, and maps `o`→`0`, `i`/`l`→`1` before lookup.
- Guessing protection: rate-limit misses on `/b/*` per IP (e.g. 20 per hour, then 429); every miss returns the same 404;
  pages send `noindex` and `Referrer-Policy: no-referrer`.
- The QR code on C4 encodes `https://{host}/b/{code}`.
