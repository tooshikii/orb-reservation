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
