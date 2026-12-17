# Handoff: teaser home page with the hopping Orb+ logotype

Goal: replace the placeholder `src/app/page.tsx` (`/`) with a one-screen teaser. The "Orb+" logotype from loader F
(`src/components/ui/orb-loader.tsx`, `.orb-hop` in `src/app/motion.css`) sits big in the middle and hops in its wave,
above "Something fun is coming.", a subline and an Instagram button. Tapping the logotype makes it do one big jump and
swaps the subline to the next cheeky line.
Stack: Next.js App Router, Tailwind, tokens, existing `motion.css`. Pure CSS motion plus one small client component.

Rules: branch from `main`, tests first, small commits. Tokens only, no hex in components. Reuse, do not copy, the
loader's logotype and keyframes. Only `/` changes: stylist pages, `/b/[token]`, `/me`, `/admin`, sign-in, API and cron
stay untouched. No new dependencies, no new running cost.

## Files (next to this file)

| File | What |
|---|---|
| `mockups/teaser.html` | Live reference: open in a browser, it hops and the tap works. Keyframes copied from `motion.css` so it runs standalone |
| `mockups/teaser-mobile.png` / `teaser-desktop.png` | 390×844 and 1440×900, at rest, 2x |
| `mockups/teaser-mobile-hop.png` | 390×844 mid-wave (O landed, r/b in the air, + spinning) |

## 1. Reuse the logotype

- Extract `Logotype` from `orb-loader.tsx` into an exported component (e.g. `src/components/ui/logotype.tsx`) with a
  `className` prop for size. `OrbLoader` keeps using it unchanged (its tests must still pass).
- Hop motion stays exactly loader F: `.orb-hop`, `orb-hop` / `orb-hop-spin`, 0.9 s, stagger `--i × --motion-hop-step`
  (110 ms), "+" spins. Hop height is `-0.55em`, so it scales with font size automatically. Do not add new hop keyframes.
- Reduced motion: already handled by the existing `.orb-hop { animation: none }` rule.

## 2. Page `/`

- Server component, `min-height: 100dvh`, paper bg, ink text, 20 px page margin. Grid rows: header, centre, footer.
- Header: "Concept studio" left, "Berlin" right. Footer: "Tue to Sat, 11 to 20" left, "@orb.plus" right. Mono 13 px muted.
- Centre (flex column, centred, gap 20):
  1. `<TeaserLogo />` (section 3).
  2. `h1` "Something fun is coming." Unbounded 800, `clamp(26px, 5vw, 44px)`, line-height 1.05, max-width 14ch.
  3. Subline `p`, mono 16, max-width 34ch, `min-height: 3em` (no layout shift on swap), `aria-live="polite"`.
     Default: "A new way to book is on its way. Until then, slide into our DMs."
  4. Link styled as the primary button: "DM us on Instagram" → `https://www.instagram.com/orb.plus/`. Ink pill, paper
     text, mono 700, height 60, padding 0 28; 150 ms colour change on hover/tap only.
- All copy (headline, subline lines, handle, hours, URL) in `src/messages/en.ts` under `t.teaser`, like the rest of the app.
- Metadata: title "Orb+ · Something fun is coming", description = default subline.

## 3. `TeaserLogo` (client component)

- `<button type="button" aria-label="Make Orb+ jump">` with `font: inherit`, no bg/border, ink colour.
  Logotype font size `clamp(88px, 26vw, 220px)`, line-height 1, padding-top `0.6em` (room for the hop and the
  big jump; nothing may overlap the header).
- Sticker "soon": acid accent fill, 1.5 px ink outline, pill, mono 700 14 px, padding 4 12, `rotate(9deg)`, absolute
  `right: -4%`, `top: 36%` of the button, `pointer-events: none`, `aria-hidden`. Static (does not hop).
- Focus ring: 2 px ink outline, offset 4, radius 16.

### Tap: big jump (add to `motion.css`, next to loader F)

- On click: advance subline index (wraps), then restart class `.orb-big` on the button (remove, force reflow, add).
- `.orb-big .orb-hop`: `animation: orb-big 1.1s cubic-bezier(.3,.7,.4,1) calc(var(--i) * 40ms) 1 both`;
  last letter uses `orb-big-spin`.
  - `orb-big`: 0 % `scale(1.2,.75)`; 45 % `translateY(-.6em) scale(.9,1.1)`; 78 % `scale(1.2,.8)`; 100 % `none`.
  - `orb-big-spin`: 0 % `scale(1.2,.75)`; 45 % `translateY(-.6em) rotate(360deg)`; 78 % `rotate(720deg) scale(1.2,.8)`;
    100 % `rotate(720deg)`.
- Remove `.orb-big` on `animationend` of the last letter; the normal wave resumes.
- Reduced motion: `.orb-big .orb-hop { animation: none }`; the tap still swaps the line.

Cheeky lines, in order: (0) default subline; (1) "Patience. Your hair is growing anyway."; (2) "Stop poking. It tickles.";
(3) "Nope, still not ready. Soon, promise."; (4) "Okay okay. You can book by DM for now."

## Design rule note
The loader F hop stays the one playful motion; this page reuses it at a big size, plus the tap jump. Nothing else moves.

## Tests
- Unit: `/` renders h1, the Instagram link with the right href, and the logo button with its aria-label.
- Unit: clicking the logo cycles the subline through all 5 lines and wraps; subline has `aria-live="polite"`.
- Existing `orb-loader.test.tsx` still passes after extracting `Logotype`.
- e2e: with reduced motion emulated, `.orb-hop` computed `animation-name` is `none`.
- e2e smoke: a seeded stylist page and a `/b/[token]` page still return 200.
