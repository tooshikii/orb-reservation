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

- Horizon is exact: `t < now + 12 weeks` (was 8; owner-meeting-rules). Days past it are left out of the result, as are days before today.
- Grid starts at each working range *after* time off is applied (off 10:00–10:15 → first slot 10:15).
- Extra hours that touch or overlap weekly hours merge into one range.
- Salon closed dates beat extra hours.
- Every-other-week: a week counts if it is an even number of weeks from the anchor date's week (Mon–Sun).
- `BUFFER_MINUTES` widens booking blocks only, not Google busy time.
- Squeeze-in (S6) checks only booking-block overlap, no buffer, as the DB constraint does.
- A working day inside the notice period shows `full`.

## Data model

- `user.role` is one value; an `admin` with a `stylist` row is both.
- ~~Gap must end before the service ends~~ Replaced by long services (owner-meeting-rules, below).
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
- C4 "Details sent to" and C7 "We've emailed you a copy" are true since step 5 (sent after the response; a failed send is only logged).
- When the Google event list fails, C2 shows slots without it rather than failing the page.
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
  until they sign in again. Reconnect email: step 5 (below). S1 banner (step 6) not built yet.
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

## Email and reminders (build step 5)

- `EmailPort` in `src/ports/email/`: `RecordingEmail` (in memory), `SmtpEmail` (nodemailer → Mailpit),
  `ResendEmail` (plain `fetch`, no SDK; `resend` package removed). `EMAIL_DRIVER` picks; unset = `recording`.
  Port takes `fromName` beyond the spec minimum (sender is `{Stylist} at ORB` on one `EMAIL_FROM` address).
- Templates: `src/emails/` (React Email, C5 layout). Every style value is a token (`sp()` throws off the space scale).
  Where the C5 mockup differs, tokens win: headline display-l 28 (mockup 26), card radius `card` 28 (mockup 20),
  pills `radius.pill`, line heights 1.5 / 1.05. Not tokens: card max width 480 and logo 120×58 (layout, from the mockup). Strings in
  `messages/en.ts` (`email`). Cut-off and hold hours read `bookingRules`. Plain-text part rendered too.
- `booking.contact` (`instagram|email`, not in the data-model handoff) keeps the C3 choice per booking. Client emails
  (confirmation, changed, cancelled) go only when it is `email`: a returning client who books by handle gets none,
  even if their record holds an email (testing.md #6). Migration backfills old rows: `email` only if the client has no handle.
  Kinds: confirmation (+ `.ics`), request sent (approval on), changed (+ `.ics`), cancelled (link to stylist page), reminder.
- Reminder subject: "Today" / "Tomorrow" / "{Tue 9 Mar}" by Berlin date, so a different `REMINDER_HOURS_BEFORE` stays right.
- Every email, stylist ones too, has sender name `{Stylist} at ORB` (integrations.md). Stylist notice (S-09) to the stylist's sign-in email: subject + one line, contact
  ("no email given" for handle-only), note (new) or reason (cancel), "Open booking" link.
- Idempotency keys `{bookingId}:{type}:{version}`: version 1, `updated_at` ms for changed, `starts_at` ms for reminder.
  Resend keeps keys 24 h; SMTP and recording dedupe per process.
- Sent in Next `after()` like calendar sync. No outbox: if the provider is down at that moment, the email is lost
  (logged). Only reminders retry (job releases the claim on failure).
- `/api/jobs/reminders` (15 min, `vercel.json`): confirmed, `reminder`, client email, start within
  `REMINDER_HOURS_BEFORE`. Claims by setting `reminder_sent_at` before sending. A reschedule clears it,
  so a moved booking gets a new reminder. A booking made less than 24 h ahead gets its reminder at the next run.
- C4b "Remind me by email" sets `client.email` + `booking.reminder`; the job picks it up (the one client email a
  handle booking gets). No confirmation is sent then. C7 "We've emailed you a copy" shows only for `contact = email`.
- Reconnect email: first `invalid_grant` flips `calendar_status` to `needs_reconnect` and emails the stylist; later
  refusals don't (status already set).
- Bounces: `POST /api/webhooks/resend` (Svix signature with `RESEND_WEBHOOK_SECRET`, 5 min tolerance, no secret = 401).
  `email.bounced` sets `booking.email_bounced_at` (not in the data-model handoff) on the client's upcoming,
  not-cancelled bookings, matched by address. Other events are ignored. S1 shows the flag in step 6.
  Webhook URL must be registered in the Resend dashboard per environment.
- ~~Not built: approved / declined emails and `expire-pending` job~~ Built with owner-meeting-rules.
- `.ics` text now escapes `;` (was a no-op replace).
- CI runs Mailpit as a service (SMTP int test, Playwright).

### Open issues (step 5 review, do later)

1. ~~**Approval emails.**~~ Done (owner-meeting-rules).
2. **No email retry.** Booking emails sent once in `after()`; provider down = email lost (logged). Needs an outbox (X-01).
3. **Reminder subject.** Ours: "Today" / "Tomorrow" / "{date}". Spec says "Tomorrow:". Ask spec owner.
4. **Reminder right after booking.** Booking made < 24 h ahead gets reminder at next run, minutes after confirmation.
   Fix idea: skip reminder if booked inside the window.
5. **Hard-coded "24 h" in UI copy.** `details.cutoffNote`, `errors.past_cutoff`, `myBooking.tooLate`,
   `booked.confirmsWithin` in `messages/en.ts` should read `bookingRules`.

## Stylist screens and admin (build step 6)

Routes: `/me` S1, `/me/services` S2, `/me/services/new|{id}` S3, `/me/hours` S4, `/me/time-off` S5, `/me/add` S6,
`/me/b/{code}` stylist view of one booking (S-08), `/admin` A1.

- Access: `server/stylist/access.ts`. Pages and actions read the stylist from the session, never an id from the
  form; every query takes `stylistId`. Non-admin on `/admin` → `/me`; admin without a stylist row on `/me` → `/admin`.
- `getSession` reads `headers()` before touching the DB, so pages stay dynamic and the build needs no DB.
- Live/draft (S-01): re-checked on every service or hours save (`refreshStatus`). Live = at least one visible
  service and one hours row. Hiding all services or clearing hours takes the page back to draft.
- S1: calendar `none` shows "Connect", `needs_reconnect` an ink banner; both re-run Google sign-in.
  Bounced flags: upcoming, not-cancelled bookings with `email_bounced_at`, with DM + open links.
- Accent fix: `--color-accent` moved to `@theme inline`. Before, `bg-accent` resolved at `:root`, so every
  page showed ice whatever `data-accent` said (client pages too).
- S2 order: ↑/↓ buttons swap neighbours and renumber `sort_order` 1…n. No delete (hide instead; bookings keep FKs).
- S3: price typed in euros ("12,50" ok). Break bar widths come from the minutes (inline `flex-grow`, data not style).
- S4: every-other-week anchor = Monday of this or next week, picked by a switch shown only when a range uses it.
  The page pre-selects the switch from the saved anchor, so re-saving keeps the rhythm. All ranges share one anchor.
  Ranges on one day may not overlap. After save, upcoming bookings with any block outside working time are listed
  (`outsideWorkingTime`, pure). Nothing moves.
- S5: "I'm off" = whole days (midnight to midnight after the last day) or a from/to date+time range;
  "Extra hours" = one day with times. "Off" lists bookings overlapping it after adding; extra never warns.
  Move / cancel link to `/me/b/{code}`; keep = do nothing.
- S6: name + Instagram or email (at least one). Free start chips load through `slotsAction` when service or day
  changes. Squeeze-in = any day + time; only the DB overlap guard applies (no notice, hours, horizon or Google busy).
  Always `confirmed` (approval never applies), `source = stylist`, `reminder` off.
  "Email {client} a confirmation" (shown with an email, ticked by default) sets `contact = email`; else `instagram`,
  so the client gets no booking emails. Default day = today (often no free time because of the 12 h notice).
- S-08: stylist moves (picker as S6, own blocks count as free, squeeze allowed) or cancels (`cancel_reason = stylist`)
  with no cut-off. Reached from `/b/{code}` (owner signed in sees "Move or cancel as stylist ›"), from S4/S5 warnings,
  S1 bounce flags, and the Google event description, which now ends with `Booking: {APP_URL}/b/{code}`.
- Emails for stylist changes: `BookingChange.by = "stylist"` sends the client email as usual and skips the stylist
  notice (they did it themselves).
- A1 invite: name, Google email, page name (slug), optional Instagram. Creates `user` (role stylist,
  `email_verified = true`: the admin vouches, Google proves it at sign-in) + draft `stylist`. Inviting the admin's
  own email adds a stylist row to the admin. Slug: lower-case letters, digits, `-`; not a route name
  (`RESERVED_SLUGS`). Sends an invite email (sender "ORB+", key `invite:{email}`, so it goes once per address).
- A1 closed days: date list with add/remove, kept sorted and unique in SQL. Rules shown from `bookingRules`.
- ~~A1 approval switch (OQ-01)~~ Removed: approval is per booking now (owner-meeting-rules).
- Not built (no spec screen): editing display name, Instagram handle or photo (OQ-06); deleting stylists.
- E2E: Next 16 keeps the previous route mounted but hidden, so strict locators can match twice; tests use
  `filter({ visible: true })` or exact labels after client navigation.
- Local runs in a worktree need a `.env.local` (gitignored): test DB, `CALENDAR_DRIVER=fake`, `EMAIL_DRIVER=smtp`,
  `E2E_LOGIN=1`.

## Loading, transitions, optimistic (branch feat/loading-transitions)

- No `loading.tsx`: each page wraps its data in its own `<Suspense>` (now `PageSuspense`), so a route
  `loading.tsx` would never show. The page fallbacks are `RouteLoader` (public, S1 subpages) or the page-size
  `OrbLoader` inside `StaffPage`.
- Loader lives at `src/components/ui/orb-loader.tsx` (HANDOFF says `src/components/OrbLoader.tsx`; repo convention).
- Public C1–C3 data comes from `cachedStylistPage` / `cachedStylistService` (`'use cache'`, tag `public-pages`,
  life `hours`). Every stylist/service/salon write calls `publicPagesChanged()` (`updateTag`).
- Actions return `ActionResult` (ADR 0002). E2E fault cookies (only with `E2E_LOGIN=1`): `e2e-delay` (all data
  + actions), `e2e-action-delay` (actions only), `e2e-fail=<action>` (fails once with db_unavailable).
- Optimistic writes go through `PendingWrites` (`/me` and `/admin` layouts). Pending values are plain state,
  not `useOptimistic`. A pending server action is an async transition and holds back navigations, so S3
  navigates first and sends the save once the form has unmounted (`after: useLeft()()`).
- T1 lives in `Page` (every page renders one), never in a layout. Header has `view-transition-name: site-header`.
  T3 is `PageSuspense`; T4 crossfades the slot grid (key = day) and month grid (key = month).
- T2: `MorphCard` (name `booking-summary-{serviceId}`) on the C1 row, C2/C3 card, C4 ticket. Off in Instagram /
  TikTok in-app browsers (`CARD_MORPH_IN_APP = false` in `src/lib/in-app-browser.ts`) until tested on phones.
- T2 C3 → C4: ships as T1 only. C4 reads the booking by token (dynamic), so its first frame is the route
  loader and the ticket can't pair with the C3 card. Making it pair needs C4's ticket outside the data wait
  (e.g. pass the summary from C3), which is more than the one-day budget. The ticket keeps its `MorphCard`
  so it pairs if C4 ever renders in the first frame.
- Browser back/forward does not animate (Next skips popstate), per HANDOFF.
- `pnpm lint` fails on stray `.claude/worktrees/*/biome.json` (old worktrees); `biome check src e2e` is clean.

## Owner meeting rules (2026-12-17, `docs/handoff/owner-meeting-rules/`)

ADRs: `docs/adr/0003-hard-soft-blocks.md` (blocks, partial constraint, stylist lock),
`docs/adr/0004-google-owns-event-length.md` (event list, Google length, moved starts). Terms in `GLOSSARY.md`.

Decided while grilling (not in the handoff, or different from it):
- Rule 6 is wider than availability.md: a new soft part over *any* hard time (Busy Google events too, not only
  other bookings) needs approval. A Busy personal event marks the stylist as away.
- Busy Google events: Free (transparent), declined and cancelled ones are ignored (as the handoff says; the
  owner tells stylists). App events count whatever their transparency (old ones were written transparent).
- Client change (C6 → change) offers only `instant` times. Moving a pending booking there confirms it.
- Stylist move (S-08) keeps the status (a pending booking stays pending) and never needs approval.
- A re-push keeps the length set in Google while the app time is unchanged; an app move resets it (ADR 0004).
- App events whose booking is cancelled are ignored; an unknown `orbBookingId` counts as hard.

Small deviations:
- `booking.contact` (enum `instagram`/`email`, migration 0005) is kept instead of a new `contact_channel` text
  column. Add `whatsapp` to the enum at rollout.
- No WhatsApp: no adapter, env vars, phone field or `whatsapp_*` columns (trial is email only, 2026-12-17).
  The client CHECK is unchanged (email or handle).
- `ClientMessagePort` lives in `src/server/messages/client-messages.ts` (it needs `BookingView`), not `src/ports/`.
- `CalendarPort.getBusy` returns `{ start, end, bookingId? }`, not `kind`: the adapter can't know a booking's
  opening, so the server splits app events (`calendarBlocks`, pure, in `src/domain/availability/`).
- `listBookingIds` became `listAppEvents` (times too), used by `calendar-sync` for length / moved starts.
- The handoff says S1 accept/decline was built behind the old flag. It wasn't: S1 "Waiting for you", the
  approved / declined / expired emails and `/api/jobs/expire-pending` (15 min cron) are new here.
- Migration: `opening_min` is clamped into 15..duration−15; a gap service under 30 min stays normal.
  Gap columns drop in a second migration (0008) so drizzle-kit doesn't ask about renames.
- `service_opening` CHECK spells `opening_min IS NOT NULL`: a NULL opening on a long service passed otherwise.
- Time off over a long service's open part now warns (S5): the client is still in the chair.
- C3 learns "needs approval" from `?k=ask` on the URL (C3 stays cache-only); the server re-checks on submit
  and returns `slot_changed` if it differs. C3 then goes back to C2 with a toast.
- Seed bleach + tone is 3 h with a 60 min opening (testing.md).
- `calendar-sync` writes Google times with `updated_at` unchanged, so email versions and the sync race guard
  don't see it as a booking change.
- e2e O5 approval-switch test removed with the switch.
- Fresh re-check on submit (C3 passes the kind C2 showed): a time that books differently, or is gone for a
  reason other than another booking (Busy Google event, hours, time off), returns `slot_changed` → C2 with
  the toast. A time another booking took stays the A6 conflict box on C3 (loading-and-optimistic; keeps
  typed values), whether found before or inside the lock. Narrower than owner-meeting-rules §2 "or gone".
- S1 Accept / Decline errors (e.g. already expired) redirect to `/me?error=<code>` and show the copy.
- `k=ask` is the one value for "needs approval" on the C2 → C3 link and in the C3 form (`ASK`, `src/lib/links.ts`).
