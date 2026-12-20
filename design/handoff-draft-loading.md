# Draft: changes to `loading-and-optimistic/HANDOFF.md` after the prototype

Status: draft for the handoff source (`docs/handoff/` is maintained outside this repo). Fold into the HANDOFF, then
delete this file.
Reference: branch `proto/loading-transitions` (not for merge). Run `pnpm dev:proto`, open `/proto`. Findings in
`src/app/proto/README.md`. Decided 2026-12-14.

Everything not listed here stays as in the HANDOFF.

## 1. Loader: "Orb+" logotype hop replaces the 3-globe loader

Replaces section 1 "Motion" and the mark/size bullets. Props, colour, timing table, accessibility and L1–L4 stay.

- Mark: the text "Orb+" in the display font (Unbounded 800), one `<span>` per letter, `aria-hidden`. No globes, no
  SVG. Colour `currentColor` (ink on paper and accent, paper on the ink button).
- Sizes: `page` = `text-display-l` (28 px), with ~12 px top padding so the hop never hits content above.
  `inline` = `text-small`, replaces the 20 px globe in the button and next to "Finding free times".
- Motion (pure CSS, so `OrbLoader` stays server-component safe; no SMIL, no Motion):
  - Each letter: 0.9 s loop, `ease-in-out`, `transform-origin: 50% 100%`, delay `index × 110 ms` (wave left → right).
  - Keyframes: 0 % / 100 % `scale(1.15, 0.85)` (landing squash) · 15 % rest · 45 % `translateY(-0.55em)
    scale(0.92, 1.08)` (stretch in the air) · 75 % rest.
  - "+": same timing, but `translateY(-0.55em) rotate(180deg)` at 45 % and `rotate(360deg)` at 75 % (one spin per hop).
  - Exact CSS: `.orb-hop` and `@keyframes proto-hop`, `proto-hop-spin` in `src/app/proto/proto.css` on the
    reference branch.
- Reduced motion: static "Orb+" (same spans, no class). Label stays. No fade.
- Files: `orb-loader.svg`, `orb-loader-mini.svg` are no longer used by the loader. `orb-globes.svg` stays for the
  header logo.
- Tests (section 5): "renders static mark under reduced motion" stays; "unique ids" no longer applies (no SVG ids).
- Design rule note: the logotype hop is the one playful motion allowed; everything else stays as listed.

## 2. Page transitions: confirmed as specified, with these changes

T1 (directional slide), T3 (loader → content) and T4 (grid crossfade) are confirmed unchanged.

### T2 shared card: needs the card outside the data wait
- Finding: the morph only plays if the summary card is on screen in the first frame of the new page. With any
  server delay, `loading.tsx` shows instead, the card is missing, and the morph never pairs (just T1). In the
  prototype it only played at 0 ms latency.
- Change: the service is known from the URL, so render the summary card in the page's static shell. Wrap only the
  data part (free times on C2, form defaults on C3) in its own `<Suspense>` with the inline loader. Each step's
  `loading.tsx` must then show the card too (or be removed in favour of the inner Suspense).
- Prefetch (Next 16.5 with `cacheComponents` + `partialPrefetching`): a default `<Link>` prefetches only the shell.
  Use `prefetch="navigation"` on the booking links and `router.prefetch(href, { kind: "navigation" })`, and
  `await navigation()` (from `next/cache`) before request data in the page. Prefetch runs only in production builds.
- Name per service (`booking-summary-${serviceId}`): one shared name breaks when C1 lists several rows.
- Optional: during the morph the old and new card text overlap for ~150 ms. Morph only the card shape and fade the
  new text in at the end.

### T2 C3 → C4 (card → ticket): open
- Does not morph in the prototype, even with C4 prefetched. `router.push` from inside the Book it action renders the
  loader first; pushing outside the action lost the transition type; an action that never resolves blocked the push.
- Needs a different approach (e.g. return the booking code from the action, then push from an effect with
  `transitionTypes`). If it does not work in a day, ship C3 → C4 with T1 only.

### Links need a `transitionTypes` prop
- `DayChip` and `TimeGrid` render plain `<Link>`s, so C2 → C3 gets no `nav-forward`. Add an optional
  `transitionTypes` prop and pass `["nav-forward"]`.

## 3. Small fixes found

- L3: the disabled primary button turns grey (`disabled:bg-muted`), but "Booking…" must stay ink (as in the mockup).
  Keep the ink background while `pending`; grey only for "not allowed yet".
- Rollback toast above a pinned primary button: with `BottomBar` on screen, raise the toast to 104 px from the bottom
  (prototype: `body:has(.sticky.bottom-0) .proto-toast`).
- S4 hours: the prototype's time inputs needed 100 px width so "18:00" is not clipped on a 375 px phone. Check the
  real S4 form at 375 px.
- Background tabs pause view transitions, so a page can look faded in a hidden tab. Ignore; not a real-device bug.

## 4. Not chosen (for the record)

| Option | Result |
|---|---|
| Loader A (spec: spinning meridians), B (globes fill with accent), C (one big globe) | Rejected. B's fill is invisible on accent |
| Loader D (globe lines draw on), E (logotype outlines draw on), G (letters rise in) | Kept on the reference branch only |
| Transition B (crossfade), C (instant) | Rejected; A chosen |
