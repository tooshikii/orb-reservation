"use client";

/** Pill switch: accent + knob right when on, surface + knob left when off. Colour change only. */
export function Switch({
  on,
  label,
  onChange,
}: {
  on: boolean;
  label: string;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`tap flex h-9 w-16 shrink-0 items-center rounded-pill line p-1 ${on ? "justify-end bg-accent" : "justify-start bg-surface"}`}
    >
      <span className="size-7 rounded-pill bg-ink" />
    </button>
  );
}
