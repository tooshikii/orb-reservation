# Handoff: vibes-check swipe showcase (preview deploy only)

Status: ready · 2026-12-17 · Not for main. Build on branch `showcase/vibes-check`, deploy as a Vercel preview.

A clickable, Tinder-style "vibes check": the client swipes through salon looks (photos), keeps the ones they like,
and sees a short result. This build is a **showcase**: no database, no auth, nothing saved. It exists so the salon
owner can try it on a phone and decide whether it fits. Two wordings (playful / calm) are switchable on the page.

## Files

- `mockups/prototype.html`: clickable reference (drag, buttons, arrow keys, tone switch). Open in a browser at 390 px.
  URL params pin states: `?screen=entry|intro|swipe|drag|result&tone=playful|calm&from=booked|link&bar=0`.
- `mockups/*.png` (390 px wide, 2x):
  - `V0-entry-booked`, `V0-entry-calm`: entry card under the booked ticket.
  - `V1-intro`: intro.
  - `V2-swipe-playful`, `V2-swipe-calm`: deck at rest. `V2b-drag-playful`, `V2b-drag-calm`: mid-drag right.
  - `V3-result-booked`: result after a booking. `V3b-result-link`: result on the standalone link.
- `orb-globes.png`: logo used by the mockup (same as `../design/logo/orb-globes.png`).
- Visual system: Orb+ Flash, `../design/HANDOFF.md` + `../design/tokens.json`. Reuse existing app components
  (header, primary button, secondary button, accent card). No new tokens.

## Branch and safety

1. Branch `showcase/vibes-check` from `main`. Never merge it to `main` (it may be deleted after the owner decides).
2. The local working tree may hold uncommitted work from another branch (`feat/owner-meeting-rules`). Do not commit,
   stash or discard it without asking Tosh. This handoff folder is untracked: copy it along to the new branch.
3. Route guard: every showcase route calls `notFound()` when `process.env.VERCEL_ENV === 'production'`.
   Works on preview and locally, 404 on the production URL even if merged by mistake.
4. `<meta name="robots" content="noindex, nofollow">` on all showcase routes.
5. No DB access, no server actions, no auth, no cookies, no localStorage, no analytics events, no new env vars.
   Render statically. State lives in React state only and resets on reload.
6. Do not change existing routes (C4 booked etc.). The booked context is faked on its own showcase route.

## Routes

| Route | Starts at | Result variant |
|---|---|---|
| `/showcase/vibes` | V1 intro | "link": majority stylist + "Book with {Name}" |
| `/showcase/vibes/booked` | V0 fake booked ticket tail + entry card | "booked": pinned note, "Done" returns to V0 |

Both accept `?tone=playful|calm` (default playful). The tone switch updates the URL with `router.replace` (no history entry).

## Content (no DB)

`src/showcase/vibes/content.ts`:

```ts
type ShowcaseStylist = { key: string; name: string; accent: AccentKey; bookingPath?: string; instagramUrl?: string };
type ShowcaseLook = { id: string; src: string | null; alt: string; stylist: string; service: string };
```

- Stylists: hardcoded here, not read from the DB. Example set in the mockup: sei (ice), lou (bubble), taiga (acid),
  constance (lilac). Only stylists with `bookingPath` get a booking link (Sei: `/sei`); others link to `instagramUrl`
  in a new tab; if neither, hide the CTA.
- Looks: 12 by default (works with 8 to 20). Order = order in the file.
- Photos: `public/showcase/vibes/look-01.jpg` … Spec: 4:5, 1080×1350, JPG, under 300 KB each, hair in focus.
  `src: null` renders the placeholder card from the mockup (wall fill, diagonal hatch, `[look-n …]` label), so the
  build can ship before photos arrive. Photos and the stylist/service per photo come from Tosh (`OPEN`).
- Use `next/image` with `sizes="(max-width: 430px) 100vw, 390px"`; `priority` on the first card; preload the next 2.
- Alt text required per look (e.g. "Bleached short crop with pink tone, by Sei").

## Screens

Mobile first, 390 px. Max content width 430 px, centred on larger screens.

- **Demo bar** (all showcase screens, top, ink fill, paper text): `DEMO · NOT SAVED` left; two-way switch
  `Playful | Calm` right (outlined paper pill, chosen half paper-filled, ink bold text), `aria-pressed`.
- **Header:** standard header; right label `BOOKED ✓` on V0, otherwise `VIBES CHECK` (playful) / `YOUR STYLE` (calm).
- **V0 entry (booked route only):** short accent ticket tail (stylist, date, time, manage link, example data) +
  black "Screenshot this ticket." note, then a white outlined card (radius 28): 3 small look thumbnails (56×70,
  radius 12; slight −4°/+3° tilt in playful, none in calm), display-m title, small body, primary button → V1.
- **V1 intro:** big photo area (stack of 3 look photos or placeholder), display-l title, body, muted hint, primary → V2.
- **V2 swipe:** segmented progress bar (one 4 px segment per look, done = ink, rest = wall) · deck fills the
  remaining height · two 60 px buttons (left outlined = no, right = yes: ink fill in playful, accent fill in calm) ·
  muted hint line.
  - Card: radius 28, 1.5 px ink outline, photo `object-fit: cover`, bottom gradient to paper with service (bold 16)
    and stylist tag (accent pill `+NAME`, the look's stylist accent).
  - Next card sits underneath at `scale(.96) translateY(10px)`.
- **V3 result:** display-l title, count line, grid of liked looks (3 columns, up to 6, 4:5, radius 14, stylist tag),
  then:
  - booked route: accent card with 📌 and the pinned line; primary "Done" → V0.
  - link route: majority-stylist line + primary "Book with {Name}" (see Content). Hidden if 0 likes.
  - Secondary button: restart → V1, clears likes.

## Swipe behaviour

- Pointer events (`pointerdown/move/up/cancel`, `setPointerCapture`), `touch-action: none` on the card only.
- Follow the finger horizontally. Playful: rotate `dx / 18` deg. Calm: no rotation.
- Stamps on the card: yes stamp top-left, no stamp top-right, opacity `clamp(±dx / 90, 0, 1)`.
  Playful: Unbounded 800 26 px, 3 px ink border, radius 14, rotated −10°/+10°, yes on accent, no on paper.
  Calm: mono 16 px pill, 1.5 px border, no rotation.
- Release: decide if `|dx| > 100` px or horizontal velocity > 0.5 px/ms; else spring back (180 ms ease-out).
- Decision: fly out ±520 px in 260 ms ease-out (playful with ±18° rotation; calm fades instead), then next card.
- Buttons and ArrowLeft / ArrowRight do the same decision. Buttons stay usable during the animation (queue, no double-decide).
- `prefers-reduced-motion: reduce`: no tilt, no fly-out, no spring; instant swap.
- After the last look → V3. Likes keep their order. Skips are never shown anywhere.
- Majority stylist = most likes; tie → stylist whose look was liked first.
- Screen readers: deck has `aria-live="polite"`; each card `role="img"` with `aria-label="Look by {Name}: {service}"`;
  buttons carry the visible text.

## Copy (exact strings)

| Key | Playful | Calm |
|---|---|---|
| header label | VIBES CHECK | YOUR STYLE |
| entry title | Wanna vibes check? | Show us your style |
| entry body | Swipe some ORB looks. {Stylist} sees what you're into before you come in. | Pick a few looks you like. {Stylist} sees them before your visit. |
| entry button | Let's go → | Pick looks → |
| intro title | Vibes check. | Your style. |
| intro body | Right if you're into it. Left if it's not you. No wrong answers. | Save the looks you like, skip the rest. |
| intro hint | {n} looks · about a minute · you can stop anytime | same |
| intro button | Start swiping → | Start → |
| no button | ✕  Nah | Skip |
| yes button | Into it  ✓ | Save look |
| yes / no stamp | INTO IT / NAH | Saved / Skipped |
| swipe hint | Swipe or tap. Only the looks you're into are kept. | Swipe or tap. Only saved looks are kept. |
| result title | Your vibe. | Your picks. |
| result count | You're into {n} look(s). | You saved {n} look(s). |
| pinned (booked) | Pinned to your booking. {Stylist} sees them before {date}. | Added to your booking. {Stylist} sees them before {date}. |
| majority (link) | Mostly +{NAME} looks. Go say hi. | Most of your picks are by {Name}. |
| result button | Done / Book with {Name} → | same |
| restart | Swipe again | Start over |

Words to avoid in both tones: match, hot, ❤️, 🔥, "rate". Copy lives in `src/showcase/vibes/copy.ts`, one object per tone.

## Tests

- Unit (Vitest): deck reducer (yes/no, last card → result, restart), majority stylist incl. tie rule, copy keys exist for both tones.
- Component (Testing Library): buttons and arrow keys advance the deck; tone switch swaps visible strings; reduced motion path.
- Route test: showcase routes `notFound()` when `VERCEL_ENV=production`.
- Run lint, typecheck and the tests that cover the new files. Manual check at 390 px in Chrome device mode and on a real phone.

## Deploy

- Push the branch; Vercel builds a preview automatically (included in the Pro plan, no extra cost).
- The showcase needs no env vars. Check whether the preview build needs `DATABASE_URL` for the rest of the app; if Preview
  env points at the production database, do not click other pages on the preview and tell Tosh.
- Previews are behind Vercel login by default. Tosh shares it with **Share → Anyone with the link** on the deployment page
  (Shareable Links, free on all plans). Re-check the link after new pushes, since each push makes a new deployment.
- Report to Tosh: preview URL of `/showcase/vibes` and `/showcase/vibes/booked`, and whether photos are placeholders.

## Out of scope

Real data model, saving likes to bookings, stylist view of likes, photo upload by clients, the "discover" mode
(swipe all stylists' looks to find a stylist), analytics, translations.
