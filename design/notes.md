# Build notes

Decisions made while building. Specs live in `docs/handoff/` (read-only).

- Tokens: `design/tokens/tokens.json` is a copy of the handoff file. Theme lives in `src/app/globals.css`
  (`@theme`); `src/design/tokens.test.ts` fails if they drift.
- Accent: set `data-accent="{key}"` on a wrapper; `bg-accent` follows it.
- Logos: PNG placeholders copied to `public/` (OQ-05).
- Lint/format: Biome.
- Auth: Better Auth (see `docs/adr/0001-auth-library.md`).
- Dates: date-fns + date-fns-tz (handoff names date-fns-tz, not `@date-fns/tz`).
