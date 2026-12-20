Update the vibes-check showcase on branch showcase/vibes-check from docs/handoff/vibes-check-showcase/HANDOFF-round2.md (round 2: auto-swipe intro, text over the stack, full-screen Tinder-style deck).

The new handoff files are untracked in the main checkout (docs/handoff/vibes-check-showcase/): HANDOFF-round2.md, CLAUDE-CODE-PROMPT-round2.md, feedback-2026-12-20.md, mockups/round2/, mockups/photos/. Copy them into the branch's docs/handoff/vibes-check-showcase/ first. Don't touch other uncommitted work in the main checkout.

Open mockups/round2/prototype-v2.html in a browser at 390 px and match it, including the motion timings in the handoff. The PNGs next to it show the key states. Reuse the existing showcase components and Orb+ Flash tokens.

Rules stay the same: showcase routes only, notFound() on VERCEL_ENV=production, no DB, nothing saved, don't touch other routes. Respect prefers-reduced-motion and clear every timer on unmount.

When done: run lint, typecheck and the showcase tests, commit on the branch, push, and tell me the preview URLs. Mention anything that looks off on iPhone Safari (safe areas, browser bars) that you couldn't check.
