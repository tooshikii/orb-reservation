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

- Reserved URL names: `b`, `me`, `admin`, `privacy`, `api`, `sign-in` are routes, so no stylist slug may use them (enforce on A1).
- C2 shows 5 day chips from `?w=` (default: the chosen day, else today). The month picker (C2b) reaches further.
  The default day is today, not the first free day (decision: no "next free" shortcut).
- C4 shows after booking (`/b/{token}?booked=1`); later visits to `/b/{token}` show C6.
- `booking.cancel_note` (not in the data-model handoff) holds the client's optional cancel reason from C7.
  `cancel_reason` still says who cancelled.
- Every booking write sets `gcal_sync = pending`; the action then syncs the calendar (step 4).
- Emails are not sent yet (step 5). C4 and C7 already say "we sent / emailed"; that becomes true in step 5.
- When Google free/busy fails, C2 shows slots without it rather than failing the page.
- Sizes not in the tokens, taken from the mockups: day chip weekday 12px, field text 18px, logo 86×32, C1 photo 330px.

## C4 ticket (2026-12-10)

- HANDOFF.md asks for Unbounded 26 (headline) and mono 17 (manage URL); neither is a token. Built as
  `text-[26px]` / `text-[17px]` in `src/app/b/[token]/ticket.tsx`. Add tokens if the design keeps them.
- Ticket padding is a little tighter than the mockup so ticket + screenshot note end by 600px at 390 wide
  (checked in e2e). A handle long enough to wrap pushes it past 600; the spec says wrap, never truncate.
- `CopyLink` (pill + Copy) is no longer on C4; kept for S1.

## Sign-in and Google Calendar (build step 4)

- Better Auth, Google only, invite-only: `disableSignUp` + a user-create hook that always refuses. Invited users
  (rows made by seed / A1) link to Google by email (`accountLinking`, Google trusted).
- Google prompt is `select_account consent` on every sign-in, so a refresh token always comes back.
- One token copy (ADR 0001 open point): the account hook encrypts the refresh token (AES-256-GCM,
  `TOKEN_ENCRYPTION_KEY`) into `stylist.google_refresh_token`, sets `calendar_status = connected`,
  `google_calendar_id = primary`, and blanks `account.refresh_token` / `access_token`.
- Test login: `POST /api/test-login {email}`, existing users only; 404 unless `NODE_ENV=test` or `E2E_LOGIN=1`.
- `/sign-in` and `/me` are bare placeholders (no design); S1 replaces `/me` in step 6.
- Adapter: plain `fetch` to Google REST, no `googleapis`. `CALENDAR_DRIVER=google`, `fake` default
  (`src/server/calendar/driver.ts`).
- Event id = booking uuid without hyphens (valid base32hex), so retries never duplicate. Upsert = PUT (also
  revives an event deleted in Google), POST on 404.
- `CalendarPort.listBookingIds` added (beyond the spec minimum) so the job can find deleted events.
- Writes run in Next `after()` once the action has answered; the job is the safety net.
  `gcal_sync = ok` only if the booking is unchanged since the sync read it (`updated_at`), else it stays pending.
- No calendar connected: writes stay `pending` (outcome `skipped`); busy time is empty.
- Auth error (`invalid_grant`, or 401 twice) sets `calendar_status = needs_reconnect`; the job skips that stylist
  until they sign in again. Reconnect email (step 5) and S1 banner (step 6) not built yet.
- `addReminderEmail` (C4b) does not re-sync, so the event description lacks an email added later.
- `/api/jobs/calendar-sync`: `Authorization: Bearer {CRON_SECRET}`, no secret = always 401. Every 5 min in
  `vercel.json`; Vercel Hobby runs crons at most daily, so the trial needs Pro or another scheduler.
- Needs a real-account check once the OAuth client exists: consent screen and scopes, refresh token returned,
  free/busy ignoring the app's transparent events, client-chosen event ids accepted.

## Real Google setup (2026-12-11)

Setup for checking step 4 against a real Google account. Secrets live only in `.env.local`, Vercel and (if a
workflow needs them) GitHub environments; never in code, notes or commits.

- 1a Google publishing status: DECIDED External + "In production", unverified, for the trial. Users click past
  the "unverified app" warning once; lifetime cap 100 new users. Testing status would expire refresh tokens after 7 days.
  Verification is needed before full launch (M5).
- 1b Scheduler for `/api/jobs/calendar-sync`: DECIDED Vercel Pro; `vercel.json` stays every 5 minutes.
  Hobby allows only daily crons and is for non-commercial use.
- 1c Real emails: seed override `SEED_ADMIN_EMAIL` / `SEED_STYLIST_EMAIL`, read only by `pnpm db:seed`;
  tests keep `*.test`. Real addresses only in `.env.local` / host env, never committed.
- Google Cloud: one project, two Web OAuth clients: `orb-local` (redirect `http://localhost:3000/api/auth/callback/google`)
  and `orb-production` (production URL, `*.vercel.app` until OQ-12). Scopes: openid, userinfo.email,
  userinfo.profile, calendar.events, calendar.freebusy.
- Previews: no real Google (redirect URIs can't be wildcards). Previews run `CALENDAR_DRIVER=fake` + test login.
- Secrets: fresh value per environment. `TOKEN_ENCRYPTION_KEY` rotation makes stored refresh tokens unreadable
  (stylists reconnect). `CRON_SECRET` is hex so it is header-safe.
