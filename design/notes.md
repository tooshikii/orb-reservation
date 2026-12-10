# Build notes

Decisions made while building. Specs live in `docs/handoff/` (read-only).

- Tokens: `design/tokens/tokens.json` is a copy of the handoff file. Theme lives in `src/app/globals.css`
  (`@theme`); `src/design/tokens.test.ts` fails if they drift.
- Accent: set `data-accent="{key}"` on a wrapper; `bg-accent` follows it.
- Logos: PNG placeholders copied to `public/` (OQ-05).
- Lint/format: Biome.
- Auth: Better Auth (see `docs/adr/0001-auth-library.md`).
- Dates: date-fns + date-fns-tz (handoff names date-fns-tz, not `@date-fns/tz`).

## Slot rules (`src/domain/availability/`)

Defaults where availability.md leaves room. Change here if the handoff says otherwise.

- Horizon is exact: `t < now + 8 weeks`. Days past it are left out of the result, as are days before today.
- Grid starts at each working range *after* time off is applied (off 10:00–10:15 → first slot 10:15).
- Extra hours that touch or overlap weekly hours merge into one range.
- Salon closed dates beat extra hours.
- Every-other-week: a week counts if it is an even number of weeks from the anchor date's week (Mon–Sun).
- `BUFFER_MINUTES` widens booking blocks only, not Google busy time.
- Squeeze-in (S6) checks only booking-block overlap, no buffer, as the DB constraint does.
- A working day inside the notice period shows `full`.

## Data model

- `user.role` is one value; an `admin` with a `stylist` row is both.
- Gap must end before the service ends (`gap_start + gap_length < duration`): with client / break / with client.
- `booking.service_name` and `price_cents` copied at booking time.
- Seed uses dates relative to `now` (tests pass a fixed `now`).

## Client flow (build step 3)

- Reserved URL names: `b`, `me`, `admin`, `privacy`, `api` are routes, so no stylist slug may use them (enforce on A1).
- C2 shows 5 day chips from `?w=` (default: the chosen day, else today). The month picker (C2b) reaches further.
  The default day is today, not the first free day (decision: no "next free" shortcut).
- C4 shows after booking (`/b/{token}?booked=1`); later visits to `/b/{token}` show C6.
- `booking.cancel_note` (not in the data-model handoff) holds the client's optional cancel reason from C7.
  `cancel_reason` still says who cancelled.
- Calendar writes are deferred: every booking write sets `gcal_sync = pending` for the calendar-sync job (step 4).
- Emails are not sent yet (step 5). C4 and C7 already say "we sent / emailed"; that becomes true in step 5.
- When Google free/busy fails, C2 shows slots without it rather than failing the page.
- Sizes not in the tokens, taken from the mockups: day chip weekday 12px, field text 18px, logo 86×32, C1 photo 330px.

## C4 ticket (2026-12-10)

- HANDOFF.md asks for Unbounded 26 (headline) and mono 17 (manage URL); neither is a token. Built as
  `text-[26px]` / `text-[17px]` in `src/app/b/[token]/ticket.tsx`. Add tokens if the design keeps them.
- Ticket padding is a little tighter than the mockup so ticket + screenshot note end by 600px at 390 wide
  (checked in e2e). A handle long enough to wrap pushes it past 600; the spec says wrap, never truncate.
- `CopyLink` (pill + Copy) is no longer on C4; kept for S1.
