"use client";

import { type AnimationEvent, type ReactNode, useRef, useState } from "react";
import { Logotype } from "@/components/ui/logotype";
import { t } from "@/messages/en";

/** Next subline index; wraps after the last line. */
export const nextLine = (i: number, count = t.teaser.lines.length) =>
  (i + 1) % count;

/**
 * Big hopping logotype. A tap does one big jump and shows the next subline.
 * `children` (the headline) sits between the logo and the subline.
 */
export function TeaserLogo({ children }: { children?: ReactNode }) {
  const [line, setLine] = useState(0);
  const ref = useRef<HTMLButtonElement>(null);

  function jump() {
    setLine(nextLine);
    const el = ref.current;
    if (!el) return;
    // Restart the jump even mid-jump: drop the class, force reflow, add it back.
    el.classList.remove("orb-big");
    void el.offsetWidth;
    el.classList.add("orb-big");
  }

  function land(e: AnimationEvent) {
    if (e.animationName === "orb-big-spin")
      ref.current?.classList.remove("orb-big");
  }

  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={t.teaser.jump}
        onClick={jump}
        onAnimationEnd={land}
        className="relative mb-2 cursor-pointer border-0 bg-transparent px-[0.1em] pt-[0.6em] text-[clamp(88px,26vw,220px)] text-ink leading-none [-webkit-tap-highlight-color:transparent] focus-visible:rounded-[16px] focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-4"
      >
        <Logotype />
        <span
          aria-hidden="true"
          data-accent="acid"
          className="pointer-events-none absolute top-[36%] right-[-4%] rotate-[9deg] rounded-pill bg-accent px-3 py-1 font-body font-bold text-small leading-[1.4] line"
        >
          {t.teaser.sticker}
        </span>
      </button>
      {children}
      <p aria-live="polite" className="m-0 min-h-[3em] max-w-[34ch]">
        {t.teaser.lines[line]}
      </p>
    </>
  );
}
