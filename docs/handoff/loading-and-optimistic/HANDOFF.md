# Handoff: loading states (ORB loader), page transitions and optimistic updates

Goal: every wait shows the ORB loader (never a frozen screen), and stylist edits feel instant through optimistic
updates with a clean rollback. Booking a slot and cancelling stay server-confirmed.
Stack: Next.js App Router, React 19 (`useOptimistic`, `useFormStatus`, `useTransition`), server actions, Tailwind,
Motion, Orb+ Flash tokens (`docs/handoff/design/tokens.json`).

Rules: branch from `main`, tests first, small commits. Use design tokens only (no hex in components).
**Builds on** `handoff/error-handling-monitoring/HANDOFF.md` (A3 15 s limits, A4 `AppError` + `userMessageKey`,
A5 error pages, A6 `submit_key` + `ConflictError`). Do that first or in the same branch; do not duplicate its error
pages, timeouts or retry rules. This handoff only adds the waiting and optimistic layer on top.
Design rule change: the trial design said "no animation". The loader and the page transitions (section 4) are now
allowed; tap feedback stays a 150 ms colour change. Nothing else moves.

## Files (next to this file)

| File | What |
|---|---|
| `orb-globes.svg` | Static globes mark, viewBox 160×60, `currentColor`. Traced approximation of `orb-globes.png` (straight meridians; the PNG's are slightly twisted). Replace with the official vector when supplied (M5); keep the same viewBox so nothing else changes |
| `orb-loader.svg` | Animated 3-globe loader (SMIL `<animate>` on meridian `rx`). Open in a browser to see it move |
| `orb-loader-mini.svg` / `orb-globe-mini.svg` | One globe, animated / static, viewBox -2 -2 84 64, thicker stroke for small sizes |
| `mockups/loader.{html,png}` | Mark, sizes, motion frames, timing line |
| `mockups/client-states.{html,png}` | L1 to L4 client screens |
| `mockups/stylist-states.{html,png}` | O1 to O3 stylist screens, rollback toast |
| `mockups/transitions.{html,png}` | T1 to T3 page transitions as frame strips (schematic screens) |

Mockup HTML is a visual reference only (frozen animation frames, inline styles). PNGs are 2x.

## 1. Loader component

`src/components/OrbLoader.tsx`, server-component safe (no hooks, no JS needed for the animation).

- Props: `size: "page" | "inline"`, `label?: string` (default "Loading"), `slowAfterMs?: number` (default 8000).
- `page`: 3 globes, 128×48 px. `inline`: 1 globe, 20 px tall (27 px wide).
- Inline the SVG markup from the files (no `<img>`) so `currentColor` works. Mask/clipPath ids must be unique per
  instance (`useId()` in a client wrapper, or a prop-generated suffix).
- Colour: `currentColor`. Ink on paper and on accent; paper on the ink primary button. Never accent-coloured lines.
- Stroke: page 1.8 units (≈1.5 px at 128 px), mini 4.5 units (≈1.5 px at 20 px), matching the 1.5 px line token.

### Motion
- Outline ellipse and 3 parallels never move. Each globe has 3 meridian ellipses whose `rx` goes R → 0 → R over
  1.2 s (`keySplines` ease-in-sine then ease-out-sine, so width = R·|cos θ|, reads as a spinning globe). The 3
  meridians are offset by 0.4 s; globes are offset by 0.1 s (left → right). Exact values are in `orb-loader.svg`.
- SMIL is used because CSS `scaleX` thins the strokes and CSS `rx` animation is not reliable in Safari. If Motion is
  preferred, animate the `rx` attribute with the same values; keep it client-only.
- **Reduced motion:** render both the animated and the static SVG; CSS
  `@media (prefers-reduced-motion: reduce)` hides the animated one and shows the static mark (`orb-globes.svg` /
  `orb-globe-mini.svg`). Label text stays. No fade (appear instantly).
- Accessibility: wrapper `role="status"`, `aria-live="polite"`, visible label or `sr-only` label; SVGs `aria-hidden`.

### Timing (all loaders, pure CSS where possible)
| Time | What |
|---|---|
| 0 ms | Control that started the wait is disabled at once (prevents double taps). Nothing else changes |
| 300 ms | Loader fades in: `opacity 0 → 1`, 120 ms, `animation-delay: 300ms`, `fill-mode: both`. Fast loads never show it |
| 8 s | Muted line "Still working… the connection is slow." (CSS `animation-delay: 8s` on `visibility`) |
| 15 s | Server limit (error handoff A3) ends the request; error page (A5) or error toast (section 3) takes over |

No minimum display time (do not delay navigation to keep a loader on screen).

## 2. Where loaders appear

| ID | Where | Behaviour |
|---|---|---|
| L1 | `loading.tsx` in `/[stylistSlug]` (C1), `/[stylistSlug]/[serviceId]/time` (C2), `/b/[code]` (C4/C6/C7), `/me` (S1-S6), `/admin` | Layout header stays; `OrbLoader size="page"` centred in the content area. 8 s line as above |
| L2 | C2 day change, C2b month change, "Next free" chip | Chosen day chip updates at once. Old slot grid stays, `opacity .4`, `pointer-events: none`, `aria-busy="true"`. Inline loader + label "Finding free times" above the grid after 300 ms. Cancel stale requests (`AbortController` or ignore out-of-order responses by request id); last tap wins |
| L3 | Every submit button that is NOT optimistic: C3 "Book it", C6 "Change time" confirm, C7 "Yes, cancel", C4b "Remind me by email" Add, S6 "Add booking", A1 Invite | `useFormStatus().pending`: disabled at once; after 300 ms label becomes the verb + "…" ("Booking…", "Cancelling…", "Adding…", "Sending…") and the arrow is replaced by `OrbLoader size="inline"` in paper. Button keeps its width (no layout jump). Form fields read-only while pending |
| L4 | Secondary buttons beside a pending primary (e.g. "Keep my booking") | Disabled, `opacity .4` |

Do not add loaders to Copy link (client-only) or to optimistic actions (section 3) unless they pass 1 s.

## 3. Optimistic updates

Use `useOptimistic` + `startTransition` around the server action; the server action returns the saved row (or
throws an `AppError`), then `revalidatePath` for the screen. The optimistic state is the UI's only source while
pending.

### Optimistic (instant)
| ID | Action | Instant UI | When the server answers |
|---|---|---|---|
| O1 | S2 show/hide a service (toggle), reorder services | Toggle / order changes at once | Nothing on success |
| O1 | S3 edit a service, Save | Go back to S2 at once with the new values in the row | Nothing on success |
| O2 | S5 add time off / extra hours | New item at the top of "Coming up", accent fill, tag "Saving…" | Tag goes away; if bookings fall inside, show the clash box under it (from the server's answer) |
| O2 | S5 remove time off | Row disappears at once | Nothing on success |
| O3 | S4 working hours, Save | Rows already show the new values; button "Saved ✓" for 2 s | List of bookings now outside the hours appears under it when returned |
| O4 | S1 "My colour" accent pick | Swatch and page `--accent` change at once | Nothing on success |
| O5 | A1 approval switch, closed days | Switch / list changes at once | Nothing on success |

- "Saving…" tag (13 px uppercase label, 1.5 px dashed muted outline, pill) shows only if the server has not answered
  after 1 s (O1, O3-O5); O2 shows it from the start because it is a new item.
- Several quick changes on the same item: queue them per item in order; the last value wins. Different items run in
  parallel.
- While any optimistic write is pending, `beforeunload` warns before closing the tab (stylist screens only).

### Rollback on failure
1. Put back the last value the server confirmed (React does this when the transition ends without a new server
   state; make sure the action throws or returns an error result, not a silent success).
2. Show the error toast: ink pill fixed 20 px from the bottom and sides (above any pinned primary button), paper text,
   "!" then "Couldn't {verb} {item}. It's back as it was." + "Try again" (paper, underlined) + "✕".
   `role="alert"`. Stays until closed, Try again, or the next optimistic action. One toast at a time (newest wins).
3. Try again re-sends the same change (same values) as a new optimistic attempt.
4. Forms (S3, S4, S5 add): when going back to the list, keep what was typed. On failure reopen the form with the typed
   values and the toast, so nothing is lost.
5. Message text comes from the error's `userMessageKey` (error handoff A4); `ValidationError` shows the field message
   in the form instead of a toast. `DbUnavailableError` uses the generic copy. Writes are never retried automatically
   (A6 rule).
6. Log one `log.warn("optimistic_rollback", { code, stylistId })` per failure (B1 allow-list).

### Not optimistic (server-confirmed, use L3)
| Action | Why |
|---|---|
| C3 Book it, C6 change time, S6 add booking from a DM | The DB `no_overlap` constraint or Google busy times can reject. Keep the pending button; on `ConflictError` show "Someone just took this time. Pick another." box at the top of C3 with a link back to C2, keep typed values, move focus to the box (A6). S6: same box, offer "Squeeze in at another time anyway" |
| C7 cancel booking (client) | The confirmation screen is the client's receipt and they may close the tab right away; the server also re-checks the 24 h cut-off. Show "Cancelled." only after success. On cut-off failure show the C6 "Less than 24 h to go" message |
| C4b add email for reminder, A1 invite | Sends email / creates accounts; client may leave at once |

## 4. Page transitions

Use React's built-in `<ViewTransition>` (React 19.3, `import { ViewTransition } from 'react'`) with Next.js App
Router navigation (`<Link transitionTypes={[...]}>`, `router.push(url, { transitionTypes })`). Docs: Next.js guide
"View transitions" (`next/dist/docs/app/guides/view-transitions.md`, Next 16.5). If the repo is on an older Next/React,
upgrade first in its own PR. No Motion library needed for this. Browsers without View Transitions just swap pages.

| ID | Where | Behaviour |
|---|---|---|
| T1 | Directional slide on every in-app navigation. `nav-forward`: C1 → C2 → C3 → C4, S1 → S2-S6, S2 → S3, C6 → C7, C6 → C2 (change time). `nav-back`: "Change" on summary cards, "← Pick another time", any "back to" link, Cancel/Keep links | Old page: fade out 150 ms ease-in + slide to −60 px over 300 ms ease-in-out. New page: slide from +60 px over 300 ms ease-in-out, fade in 210 ms ease-out starting at 150 ms. Mirror for `nav-back` |
| T1 | Header | `viewTransitionName: 'site-header'`, `::view-transition-group(site-header) { animation: none }`. Header and logo never move |
| T2 | Shared card: C1 chosen service row ↔ C2/C3 summary card (`name="booking-summary"`), C3 summary card → C4 booked ticket (same name) | Card travels and reshapes 300 ms ease-in-out while the rest does T1. `share="morph" default="none"` on both ends. Only plays when the target page is prefetched; otherwise the page just does T1 (fine) |
| T3 | Suspense reveal after the L1 loader | Wrap the `loading.tsx` fallback in `<ViewTransition exit="loader-out" default="none">` (fade 150 ms) and page content in `enter="content-in"` (fade 210 ms + rise 16 px, from 150 ms). Plays only when the loader actually showed |
| T4 | C2 day change (L2), C2b month change | Slot grid / month grid crossfade 150 ms (`<ViewTransition>` around the grid, `key` = day/month, update inside `startTransition`) |

Rules:
- Put the T1 wrapper in each `page.tsx`, not in layouts (layouts persist, so enter/exit never fire there).
- `default: 'none'` everywhere, so `router.refresh()`, `revalidatePath` after optimistic saves (section 3), toasts and
  error pages never animate.
- Browser back/forward and swipe-back do not animate (Next skips `popstate`). Accept it; do not build a workaround.
- Prefetch the next booking step (`<Link prefetch>` is default; also `router.prefetch` C3 when a slot is chosen) so
  T2 can morph and the L1 loader rarely shows.
- Total time max 360 ms. Never block input: the new page is interactive as soon as it renders.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce) { ::view-transition-group(*), ::view-transition-old(*),
  ::view-transition-new(*) { animation: none !important } }` (instant swap, matches the "no motion at all" token).
- Test in Instagram's in-app browser on iPhone and Android (WebViews): if it stutters there, turn off T2 in the
  Instagram browser (same UA check as the calendar button) and keep T1.
- Playwright: one test that a forward navigation still lands on the right page with `prefers-reduced-motion` on and
  off; no visual assertions on the animation itself.

## 5. Tests
- Unit: `OrbLoader` renders static mark under `prefers-reduced-motion` (emulate in Playwright), unique ids for two
  instances on one page.
- Playwright (throttle server actions with a test-only delay env, only under the existing `E2E_LOGIN` guard):
  - Fast response (< 300 ms): loader never visible.
  - Slow C2 day change: grid dimmed, inline loader visible, out-of-order responses do not overwrite the newer day.
  - Book it: double tap creates one booking; button shows "Booking…".
  - S2 hide toggle with forced server error: toggle returns, toast with Try again, Try again succeeds.
  - S5 add time off with forced error: form reopens with typed values.
- Existing tests stay green.

## Out of scope
Skeleton screens, other motion (parked with the look-and-feel work), offline mode, the official
vector logo.
