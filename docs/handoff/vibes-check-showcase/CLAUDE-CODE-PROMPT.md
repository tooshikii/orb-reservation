Build the vibes-check swipe showcase from docs/handoff/vibes-check-showcase/HANDOFF.md.
Open docs/handoff/vibes-check-showcase/mockups/prototype.html and the PNGs next to it and match them; reuse the existing Orb+ Flash tokens and components.

Before you start:
- The working tree may have uncommitted changes on another branch. Don't commit, stash or discard them without asking me first.
- Create branch showcase/vibes-check from main and bring the untracked docs/handoff/vibes-check-showcase/ folder along.

Rules:
- Showcase only: routes /showcase/vibes and /showcase/vibes/booked, notFound() when VERCEL_ENV=production, noindex.
- No database, no auth, no server actions, no new env vars, nothing saved. Content and copy in src/showcase/vibes/.
- Photos aren't ready yet: use the placeholder cards (src: null) and make dropping JPGs into public/showcase/vibes/ the only step to swap them in.
- Don't touch existing routes.

When done: run lint, typecheck and the new tests, commit on the branch, push it, and tell me the Vercel preview URLs for both routes. Tell me if the preview build needs DATABASE_URL or points at the production database.
