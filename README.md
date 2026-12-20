# ORB+ booking

Booking app for the ORB+ salon, Berlin. Specs: `docs/handoff/README.md`.
Releasing and migrations in production: `docs/release.md`.

## Local setup

```bash
pnpm install
pnpm services:up          # Postgres :5432, Mailpit :1025 (UI http://localhost:8025)
cp .env.example .env.local # DATABASE_URL=postgres://orb:orb@localhost:5432/orb
pnpm dev
```

## Scripts

| Script | Does |
|---|---|
| `pnpm lint` / `pnpm typecheck` | Biome, tsc |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm test:int` | Integration tests against Docker Postgres (`orb_test` DB) |
| `pnpm test:e2e` | Playwright at 390px; resets + seeds the `DATABASE_URL` DB (port `E2E_PORT`, default 3210) |
| `pnpm db:generate` | New migration from `src/db/schema.ts` |
| `pnpm db:migrate` / `pnpm db:seed` | Apply migrations / reset and seed (Sei) |
| `pnpm db:pending` | List migrations not yet applied to `DATABASE_URL` |
| `pnpm db:check-migrations <base>` | PR migration check: edited or destructive migrations |
