# Handoff: vibes-check showcase, round 2 (motion + full-screen deck)

Status: ready · 2026-12-20 · Branch `showcase/vibes-check` only (never merge). Builds on `HANDOFF.md` in this folder:
everything there still applies unless this file changes it.

## Files

- `mockups/round2/prototype-v2.html`: clickable + animated reference. Open at 390 px (uses `../photos/` and `../../orb-globes.png`).
  URL params: `?screen=entry|intro|swipe|drag|result&tone=playful|calm&from=booked|link&freeze=1`
  (`freeze=1` stops the intro demo mid-drag, for screenshots).
- `mockups/round2/*.png` (390 px, 2x): `V1-intro-demo`, `V1-intro-calm`, `V2-swipe-full`, `V2b-drag-full`,
  `V2-swipe-calm`, `V3-result`, `V0-entry`.
- `mockups/photos/look-01…12.jpg`: same files as `public/showcase/vibes/` on the branch.
- `feedback-2026-12-20.md`: the feedback this round answers.
- Timing values below are the source of truth; the prototype matches them.

## Changes

### 1. Intro (V1): stack fills the screen, plays a swipe demo, text over it

Layout:
- Demo bar + header stay. Below the header: a stage that takes all free height (`flex: 1`), then the primary button
  (60 px, pinned bottom, 24 px bottom padding). No separate text block under the stage any more.
- Stage holds a stack of 3 photo cards (`inset: 6px 0 0 0`, radius 28, 1.5 px ink outline, photo `cover`).
  Depth 0 = front. Depth 1: `rotate(-4deg) scale(.94) translateY(-10px)`. Depth 2: `rotate(5deg) scale(.88) translateY(-20px)`.
  Calm: no rotation (`scale(.95) translateY(-12px)` / `scale(.9) translateY(-24px)`).
- Text overlay on the bottom of the stage, above the cards: title (Unbounded 800, 30 px), body (16 px), hint
  (14 px muted, now `"{n} looks · about a minute"`). Background: paper fade
  `linear-gradient(transparent, paper 92% at 42%, paper at 70%)`, 90 px top padding, 22 px sides, follows the card radius at the bottom.
  `pointer-events: none`.

Text entrance:
- Title and body split into words; each word goes from `opacity 0, translateY(14px)` to rest in 520 ms
  `cubic-bezier(.2,.8,.2,1)`. Stagger 70 ms per word. Title starts at 250 ms, body at 500 ms after the screen shows.
  Runs again when the tone switch changes the words.

Auto swipe demo (loop):
- First step 1300 ms after the screen shows, then every 3000 ms. Direction alternates: right (yes stamp), left (no stamp), …
- One step:
  1. 0 ms: a "finger" dot (44 px circle, 2 px ink border, paper at 70 %) appears at the card centre (42 % from top).
     Front card and dot move `dir × 110 px` in 700 ms `cubic-bezier(.3,.6,.3,1)`; card rotates `dir × 7deg` (calm: 0).
     The matching stamp fades in (500 ms, 200 ms delay).
  2. 900 ms: dot fades out; card flies to `dir × 520 px`, rotate `dir × 20deg` (calm: fades instead), 280 ms ease-in.
  3. 1250 ms: the used card goes to the back; the stack re-renders at the new depths with a 520 ms
     `cubic-bezier(.2,.8,.2,1)` transform transition, so the next card visibly steps forward.
- Uses the first looks of the deck in turn (3 visible at a time).
- Stops for good on pointerdown on the stage, on Start, and when leaving the screen.
- `prefers-reduced-motion: reduce`: static stack, no dot, words shown at once.
- Keep it on the client; no timers left running after unmount.

### 2. Swipe (V2): full screen, Tinder-like

- Covers the whole viewport (`position: fixed; inset: 0`, `100dvh`, respect `env(safe-area-inset-*)`), ink background.
  Demo bar and header are hidden on this screen. Body scroll locked while it's open.
- Deck: `inset: 8px` (+ safe areas). Card radius 24, 1.5 px ink outline, photo `cover`, centred.
  Next card underneath at `scale(.95)`; it eases to `scale(1)` in 260 ms when the front card is decided.
- On the photo:
  - Bottom gradient: 46 % height, transparent → ink at 85 %.
  - Service: Unbounded 800, 28 px, paper, 18 px from the left, 112 px above the bottom. Stylist tag (accent pill, ink text) under it.
  - Stamps at 70 px from the top (same styles as round 1).
- Overlays (above the deck, `z` higher, not part of the moving card):
  - Story progress bars: 16 px from the top, 18 px sides, 3 px tall, 4 px gap, paper at 40 %, done = paper.
  - Top bar at 28 px: left a pill (ink at 55 % + 6 px backdrop blur, 12 px tracked "DEMO" + the Playful/Calm switch, smaller);
    right a 40 px round ✕ button (same glass) = stop now and go to the result.
  - Action buttons: centred, 34 px from the bottom, 28 px gap, 68 px circles, 2 px ink border, shadow `0 6px 18px rgba(0,0,0,.35)`.
    No = paper with ✕, yes = accent with ✓. Labels under them in 12 px tracked paper caps: NAH / INTO IT (calm: SKIP / SAVE).
    `aria-label` = the label.
- Swipe physics as round 1 (follow finger, tilt `dx/18` playful, stamps fade by `dx/90`, decide at 100 px or
  velocity > 0.5 px/ms with at least 30 px). Fly-out ±560 px, ±20deg, 260 ms ease-out; next card renders at 250 ms.
  Ignore new decisions while one is animating.
- Preload the photo 2 cards ahead.
- Photos: still 4:5 files. Full height crops their sides; that is accepted for the showcase (taller 9:16 crops may come later,
  then `content.ts` stays the same, only the JPGs change).

### 3. Small copy changes

| Key | Playful | Calm |
|---|---|---|
| intro hint | {n} looks · about a minute | same |
| action labels | NAH / INTO IT | SKIP / SAVE |

Everything else as in `HANDOFF.md`.

### Unchanged

Entry (V0), result (V3), routes, guard, no DB, content model, tests approach.

## Tests

- Update component tests for the new deck markup (buttons now by `aria-label`), the ✕ "stop now" button → result, and that the
  intro demo timer is cleared on unmount and on pointerdown. Reduced-motion: no demo timer starts.
- Run lint, typecheck and the showcase tests. Check by hand on an iPhone in Safari and inside the Instagram in-app browser
  (full screen with browser bars, safe areas).
