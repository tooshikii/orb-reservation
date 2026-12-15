import { t } from "@/messages/en";
import { Logotype } from "./logotype";

type Size = "page" | "inline";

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
        <Logotype className="text-small" />
        <span className={hideLabel ? "sr-only" : "label"}>{label}</span>
      </output>
    );
  return (
    <output
      aria-live="polite"
      className="orb-loader flex flex-col items-center gap-2 py-10 text-center"
    >
      <Logotype className="pt-3 text-display-l" />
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
