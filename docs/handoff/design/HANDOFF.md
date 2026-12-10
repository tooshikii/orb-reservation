# Handoff: ORB+ booking trial (POC), "Orb+ Flash" UI

Technical spec for Claude Code. Updated 2026-12-10.

## Files and references

- Tokens: `tokens.json` (next to this file)
- Logo: `logo/orb-globes.png` (globes only, transparent) and `logo/orb-lockup.png` (globes + "Orb+"). Raster placeholders; swap for SVG when supplied (`OPEN OQ-05`).
- Mockups: `mockups/` (next to this file). Match these visually.
  - `*.png`: one per screen at 390px wide (2x pixel density); `components.png` and `tokens-and-rules.png` at 1280px.
  - `*.html`: the same screens as static HTML/CSS (open in a browser, inspect exact spacing and styles).
    Visual reference only, not production code: inline styles and hex values are there for inspection;
    the app must use tokens. `--accent` defaults to ice; change it in `:root` to preview other accents.
  - Files: `C1-stylist-page`, `C2-pick-time`, `C3-details`, `C4-booked`, `C5-email`, `S1-stylist-home`,
    `components`, `tokens-and-rules`. Links C1 → C2 → C3 → C4 work in the HTML.
  - `[bracketed]` text is placeholder content (prices, address, handles). Stylist and client names in the mockups are examples; seed data uses Sei (see `../architecture/testing.md`).
- Screen content, flows and logic for undrawn screens: `../stories/screens.md` and `../stories/stories.md`.

## Build rules

- `docs/handoff/` is read-only. Copy `tokens.json` into the app (e.g. `design/tokens`) and record build decisions in `design/notes.md`.
  All colours and sizes in code come from the tokens. No hardcoded values.
- Mobile first: test at 390px wide first, in Instagram's in-app browser.
- Body text at least 16px. 13–14px labels/hints use `ink` or `muted` (6.7:1 on paper).
- Real text stays real text (no text in images). Alt text on every image. Salon name and Berlin in page metadata.
- Respect `prefers-reduced-motion`. No animation in the trial; tap feedback is a 150ms colour change only.

## Tokens in short

| Token | Value | Use |
|---|---|---|
| paper | #F2F2EF | page background |
| surface | #FFFFFF | input fields, link boxes |
| ink | #0A0A0A | all text, 1.5px lines, main button |
| muted | #55554F | small hints only |
| wall | #DCDCD8 | photo placeholders, email background |
| accent (per stylist) | ice #8FD6E8 · acid #D4FF3A · bubble #FF9AC8 · tangerine #FFA24C · lilac #C3A8FF · mint #7FE0B0 | chosen service, chosen time, summary card, "booked" card |

Fonts: Unbounded 800 for display (34/28/22/18), JetBrains Mono 400/700 for everything else
(16 body, 14 small, 13 uppercase labels at 0.12em). Both from Google Fonts. Emails fall back to Arial Black / system mono.

Shapes: everything interactive is a pill (radius = half its height). Lines are 1.5px ink.
Spacing: 4/8/12/16/20/24/32, 20px side margins.
Sizes: tap targets min 44px, fields 52px, day chips 60px, primary button 60px.

## Per-stylist accent

- Stylist record has `accent` (one of the 6 keys), default `ice`. Set on S1 ("My colour").
- Client pages for that stylist (C1–C4) and their emails (C5) set CSS variable `--accent`.
- Accent is ONLY a fill behind ink text, always with a 1.5px ink outline. Never a text colour.
- "Selected" never by colour alone: also bold + ✓ (slots), filled ● (service), ink fill (day chip).
  Accents are ~1.0–1.8:1 against paper, so the outline is required. All 6 pass 9:1+ with ink text on top.

## Components

1. **Primary button:** ink fill, paper text, Unbounded 800 18px, 60px tall, pill. Text left, arrow right. One per screen,
   pinned 28px from the bottom on booking steps.
2. **Secondary button:** 1.5px ink outline, 52px, mono 16px.
3. **Text link:** underline, 4px offset, min 44px tap height.
4. **Service row:** top rule, name + price bold 16, description 14. Chosen: accent fill + outline + ●.
5. **Day chip:** 60px pill, weekday (12) + date (Unbounded 18). States: free (outline), chosen (ink fill),
   off (dashed muted outline, label "off"), full (struck through).
6. **Time slot:** 44px pill, 3-column grid. Chosen: accent fill, bold, ✓.
7. **Field:** uppercase label above, white 52px pill input, 18px text. Error: keep outline, "!" message below in ink.
8. **Two-way switch** (Instagram / Email): outlined pill, chosen half ink-filled.
9. **Header:** globes logo 86×32 top left (links to salon home); step "1 / 2" or section label right; 1.5px rule below.
10. **Settings row:** 60px, bold title + muted sub-line, "›" right, rules between rows.
11. **Summary card:** accent fill + outline, radius 26–28. On C2/C3 (booking summary) and C4 ("You're booked.").
12. **Copy-link box:** white pill with the link (ellipsis) + secondary "Copy" button.
13. **Error toast** (not drawn): ink fill, paper text, mono 16px, pill, 20px from the top, `role="alert"`, stays until dismissed or 6 s. No animation. Used when a chosen time was just taken (C2/C3).

## Screens

Drawn (see `mockups/`): C1 stylist page, C2 pick a time, C3 details, C4 booked (Instagram-only case), C5 email, S1 stylist home.
All other trial screens: take content and logic from `../stories/screens.md`, build from the components above:
C2b month picker, C4 email variant, C6 my booking, C7 cancel, S2 services, S3 edit service (with processing gap),
S4 hours, S5 time off, S6 add DM booking, A1 admin.

Design overrides (win over anything in stories):
- Client flow after choosing a service is 2 steps: pick a time, then details. No "next free time" shortcut button.
- S1 has a "My colour" section: 6 swatches + live preview of a chosen time slot.
- Booking approval block (S1/C4) is not drawn. Build it behind a config flag, default off, see `OPEN OQ-01`.

## Do not build in the trial

Spin the Orb, line-up flyer confirmation, book from a photo, flash on tap, vibes instead of services, remember me,
globe spin, blackletter accent font, any animation.

## Open inputs (use placeholders)

See `../open-questions.md`: OQ-01 (approval flag), OQ-05 (SVG logo), OQ-06 (stylist photos), OQ-07 (services, prices, address, handles as seed data).
