# Overview

## Components

```
Client (phone, often inside Instagram's in-app browser)
   │  HTTPS
   ▼
Next.js app (Vercel) ── Drizzle ──► PostgreSQL (Supabase, EU region)
   │            │
   │            ├── CalendarPort ──► Google Calendar API (per stylist, OAuth)
   │            └── EmailPort ─────► Resend
   │
   └── /api/jobs/* ◄── scheduler (Vercel Cron; any scheduler that can call a URL)
Stylists and admin sign in with Google (Better Auth or Auth.js, users in the app's own DB).
```

Only the server talks to outside services. The database is the source of truth; Google Calendar is
the stylist's view of their day and a source of busy time.

## Stack

| Area | Choice |
|---|---|
| Framework | Next.js (App Router), TypeScript, pnpm |
| Styling | Tailwind CSS, theme built from `docs/handoff/design/tokens.json` |
| Animation | Motion installed; no animation in the trial (see design handoff) |
| Validation | zod: one schema per form, used in the browser and again on the server |
| Database | PostgreSQL on Supabase (EU region), used as plain Postgres through Drizzle and a `DATABASE_URL`. Do not use Supabase Auth, Storage client or its JS client for data |
| Sign-in | Better Auth or Auth.js with Google; users stored in the app DB (pick one, record it in your notes) |
| Dates | date-fns + date-fns-tz. Store UTC (`timestamptz`), show `Europe/Berlin` |
| Email | React Email templates, sent through `EmailPort` (Resend driver in prod) |
| Tests | Vitest (unit, integration), Playwright (browser), MSW, Mailpit |
| CI/CD | GitHub Actions (see `ci-cd.md`) |
| Hosting | Vercel + Supabase + Resend for now. `OPEN OQ-04` may move to AWS: keep host-specific code in adapters and config |

Lint and format: ESLint + Prettier, or Biome. Dependency updates: Renovate or Dependabot.

## Ports and adapters (required from the start)

Google Calendar and email each sit behind an interface the app owns. Business code never imports
the Google or Resend SDKs directly.

| Port | Real adapter | Test/local adapters | Selected by |
|---|---|---|---|
| `CalendarPort` | Google Calendar API | `FakeCalendar` (in memory, seedable busy times); MSW in integration tests | env `CALENDAR_DRIVER=google|fake` |
| `EmailPort` | Resend | `RecordingEmail` (in memory, for assertions); SMTP to Mailpit (local and Playwright) | env `EMAIL_DRIVER=resend|recording|smtp` |

`CalendarPort` minimum: `getBusy(stylistId, from, to)`, `upsertEvent(booking)`, `deleteEvent(booking)`.
`EmailPort` minimum: `send({ to, subject, react, attachments?, idempotencyKey })`.

## Routes (suggested)

| Path | Screen |
|---|---|
| `/` | Salon home placeholder (not designed for the trial; a simple list of stylist links is fine) |
| `/{stylistSlug}` | C1 stylist page. Query `?ig={handle}` pre-fills the Instagram handle on C3 |
| `/{stylistSlug}/{serviceId}/time` | C2 pick a time (C2b month picker inside) |
| `/{stylistSlug}/{serviceId}/details` | C3 details |
| `/b/{code}` | C4 booked, C6 my booking, C7 cancel (by state) |
| `/me` | S1 stylist home and S2 to S6 under it |
| `/admin` | A1 |
| `/privacy` | Privacy notice (`OPEN OQ-11` text) |
| `/api/jobs/reminders`, `/api/jobs/calendar-sync`, `/api/jobs/expire-pending` | Timed jobs, protected by a `CRON_SECRET` header |

## Config

| Key | Default | Notes |
|---|---|---|
| `MIN_NOTICE_HOURS` | 12 | Trial value |
| `HORIZON_WEEKS` | 12 | Owner meeting 2026-12-16 |
| `CHANGE_CUTOFF_HOURS` | 24 | Trial value |
| `REMINDER_HOURS_BEFORE` | 24 | Sent the day before |
| `PENDING_HOLD_HOURS` | 24 | Bookings that need approval |
| `PENDING_MIN_LEAD_HOURS` | 2 | Pending expires at least this long before start (`OPEN OQ-15`) |
| `SLOT_STEP_MINUTES` | 30 | Start-time grid on C2 |
| `BUFFER_MINUTES` | 0 | Between bookings |
| `TIMEZONE` | `Europe/Berlin` | |

Trial rules are salon-wide constants (A1 shows them read-only). Per-stylist rules come later.
## Environment variables

Listed in `.env.example` at the repo root (no values). Keep it in sync when you add a key.

| Key | Used for |
|---|---|
| `APP_URL` | Absolute links in emails and calendar events |
| `DATABASE_URL` | PostgreSQL (local Docker, Supabase in preview/prod) |
| `AUTH_SECRET` | Session signing for the auth library |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in and calendar access |
| `TOKEN_ENCRYPTION_KEY` | Encrypting stored Google refresh tokens |
| `CALENDAR_DRIVER` | `google` or `fake` |
| `EMAIL_DRIVER` | `resend`, `recording` or `smtp` |
| `EMAIL_FROM` | The one salon sender address |
| `RESEND_API_KEY` | Resend driver |
| `SMTP_HOST`, `SMTP_PORT` | SMTP driver (Mailpit locally: `localhost`, `1025`) |
| `CRON_SECRET` | Protects `/api/jobs/*` |
| `E2E_LOGIN` | `1` enables the test-only login; never set in production |

Secrets (Google OAuth, Resend key, DB URL, `CRON_SECRET`, token-encryption key) live in GitHub environments and the host, never in code.
