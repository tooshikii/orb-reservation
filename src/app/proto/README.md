# Prototype: loader, page transitions, optimistic updates

Dev-only playground for `docs/handoff/loading-and-optimistic/HANDOFF.md`. Compare variants before building them for real.
Fake data only (stylist Sei, 3 services, fake free times). No DB, no Google, no email. "Server calls" are async
functions with a delay. The real booking flow, server actions and DB are untouched.

## Run

```bash
pnpm dev:proto          # NEXT_PUBLIC_PROTO=1 next dev -H 0.0.0.0, port 3000
```

Open http://localhost:3000/proto. On a phone on the same Wi-Fi: `http://<your-mac-LAN-IP>:3000/proto`
(`ipconfig getifaddr en0` prints the IP).

Prefetch only runs in a production build, and the shared-card morph (T2) needs the next page prefetched. To see the
morph:

```bash
pnpm start:proto        # build with the flag, then next start -H 0.0.0.0 -p 3001
```

Gate: `app/proto/layout.tsx` calls `notFound()` unless `NEXT_PUBLIC_PROTO=1` and `VERCEL` is unset. The flag is inlined
at build time, so a normal build serves 404 on every /proto route.

## Pages

| Route | What |
|---|---|
| `/proto` | Index, what to try |
| `/proto/book` | C1 → C2 → C3 → C4. L1 (`loading.tsx` per step) + T3, L2 day change, L3 "Book it", slot taken (fail on), T1, T2 |
| `/proto/me` | S1 → S2 show/hide (O1), S5 time off add/remove (O2), S4 hours Save (O3). `useOptimistic`, rollback toast + Try again |
| `/proto/loaders` | All 3 loaders, page + inline, on paper, on accent, inside the ink button. "Replay timing" remounts them |

## Control panel (top right, every page)

Choices persist in localStorage (`orb-proto-settings`). Latency is also a cookie, so server pages wait too (route loader).

| Control | Effect |
|---|---|
| Fake latency 0 / 200 / 800 / 3000 / 10000 ms | Every fake call and every page render waits this long |
| Force next save to fail | The next save (Book it, any /me write) fails once, then the switch turns itself off, so Try again succeeds. Day changes never fail |
| Reduced motion | Follow system, or force on (`data-proto-rm` on `<html>`): static mark, no page motion |
| Loader A / B / C | A: spec (3 globes, spinning meridians, SMIL). B: same mark, no spin, the 3 globes fill with the accent in turn (1.2 s loop, ink outline stays). C: one spinning globe (`orb-loader-mini`) at page size |
| Transition A / B / C | A: spec (60 px directional slide + fade, header fixed). B: crossfade only (150 ms out, 210 ms in). C: none (instant) |
| Shared card morph | Service row (C1) → summary card (C2, C3) → ticket (C4). Off, or Transition C, turns it off |

All loaders follow the HANDOFF timing: hidden under 300 ms, 120 ms fade, "Still working…" after 8 s, static mark
under reduced motion. Inline size uses the mini globe for A and C, a filling mini globe for B.

## Files

- `_lib/settings.ts`: panel store. `_lib/fake-data.ts`, `_lib/fake-server.ts` (`fakeCall`), `_lib/server-delay.ts`
- `_lib/stylist-db.ts`: in-memory "server" for /me, per-item write queue, rollback toast store, beforeunload guard
- `_components/orb-loader.tsx`: the 3 variants, marks inlined from the handoff SVGs (unique mask ids per instance)
- `_components/transitions.tsx`: `PageTransition` (T1 + T3), `Morph` (T2), `RouteLoader` (L1), `NavIntercept`
- `proto.css`: loader timing, view-transition keyframes, reduced-motion rules

## Decisions (2026-12-14)

- **Reduced motion:** follow the system setting.
- **Loader:** F ("Orb+" letters hop, + spins; static logotype under reduced motion). A–C rejected; D, E, G kept for reference.
- **Page transition:** A (60 px slide + fade, header fixed).
- **Shared card morph:** on. Only pairs if the summary card renders before the data, so each step's
  `loading.tsx` (or static shell) must already hold the card, with the inline loader where the data goes.

## Findings for the real build

- **Morph needs the page fully prefetched.** With `partialPrefetching`, a default `<Link>` only fetches the shell
  (`loading.tsx`), so the loader always sits between pages and the morph never pairs. Here: `await navigation()`
  before request data in the page, plus `prefetch="navigation"` on links (or `router.prefetch(href, { kind:
  "navigation" })`). Verified in a prod build for C1 → C2 and C2 → C3, but only at 0 ms latency: with any delay
  the page swaps to the loader first and the card has no row to pair with.
- **Mid-morph text overlaps** (old row text over new card text). Better: move only the card shape, fade the new
  text in at the end.
- **C3 → C4 does not morph** even with C4 prefetched: a `router.push` from inside the form action renders the
  loader first. Pushing outside the action lost the transition type, and a never-ending action blocked the push.
  Needs a different approach in the real build (e.g. push from an effect after the action returns).
- **Disabled primary button turns grey** (`disabled:bg-muted`), but the L3 mockup shows it ink while "Booking…". The
  prototype overrides it (`.proto-pending`).
- **Loader B on accent:** the accent fill is invisible on an accent background.
- **Rollback toast vs pinned button:** the toast sits above the BottomBar via `body:has(.sticky.bottom-0)`.
- Real `DayChip` and `TimeGrid` render plain `<Link>`s (no `transitionTypes`); the prototype catches their clicks
  (`NavIntercept`, `onClickCapture` on the chips). The real build should add a `transitionTypes` prop instead.
- Unfocused or background tabs pause view transitions, so the page can look faded until it repaints. Real
  devices are fine.
