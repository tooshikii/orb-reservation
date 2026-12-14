import type { CSSProperties } from "react";
import { t } from "@/messages/en";

type Size = "page" | "inline";

const LETTERS = [..."Orb+"];

/** "Orb+" in the display font, one span per letter. Hops in CSS; static under reduced motion. */
function Logotype({ size }: { size: Size }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex font-display font-extrabold leading-none ${size === "page" ? "pt-3 text-display-l" : "text-small"}`}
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

/**
 * Loader F. Hidden for 300 ms, then fades in; "Still working…" after `slowAfterMs`.
 * Pure CSS, so it works in server components. Colour is `currentColor`.
 */
export function OrbLoader({
  size,
  label = t.loader.loading,
  slowAfterMs = 8000,
  hideLabel = false,
}: {
  size: Size;
  label?: string;
  slowAfterMs?: number;
  /** Inline only: label for screen readers only (e.g. inside a button). */
  hideLabel?: boolean;
}) {
  if (size === "inline")
    return (
      <output
        aria-live="polite"
        className="orb-loader inline-flex items-center gap-2"
      >
        <Logotype size="inline" />
        <span className={hideLabel ? "sr-only" : "label"}>{label}</span>
      </output>
    );
  return (
    <output
      aria-live="polite"
      className="orb-loader flex flex-col items-center gap-2 py-10 text-center"
    >
      <Logotype size="page" />
      <span className="label">{label}</span>
      <span
        className="orb-slow text-small text-muted"
        style={{ animationDelay: `${slowAfterMs}ms` }}
      >
        {t.loader.slow}
      </span>
    </output>
  );
}
