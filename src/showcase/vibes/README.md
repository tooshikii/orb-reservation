# Vibes-check showcase

Spec: `docs/handoff/vibes-check-showcase/HANDOFF.md` + `HANDOFF-round2.md` (motion, full-screen deck). Branch `showcase/vibes-check` only. Never merge to `main`.

Routes: `/showcase/vibes` (standalone link) and `/showcase/vibes/booked` (after a fake booking). Both 404 when
`VERCEL_ENV=production`. No DB, no auth, nothing saved.

## Swap in photos

Drop JPGs into `public/showcase/vibes/`, named by look id: `look-01.jpg` … `look-12.jpg`. Push. That's all.
A look without a file keeps its placeholder card.

Photo spec: 4:5, 1080×1350, under 300 KB, hair in focus.

To change who did which look, the service or the alt text, edit `content.ts`. Copy lives in `copy.ts`.
