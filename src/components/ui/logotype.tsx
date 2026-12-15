import type { CSSProperties } from "react";

const LETTERS = [..."Orb+"];

/**
 * "Orb+" in the display font, one span per letter (loader F).
 * Hops in CSS (`.orb-hop`); static under reduced motion. Size comes from `className`.
 */
export function Logotype({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex font-display font-extrabold leading-none ${className}`}
    >
      {LETTERS.map((ch, i) => (
        <span
          key={ch}
          className="orb-hop"
          style={{ "--i": i } as CSSProperties}
        >
          {ch}
        </span>
      ))}
    </span>
  );
}
