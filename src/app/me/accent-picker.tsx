"use client";

import { useEffect, useRef } from "react";
import { usePendingWrites } from "@/components/staff/pending-writes";
import { SavingTag } from "@/components/staff/saving-tag";
import { t } from "@/messages/en";
import { accentSchema } from "@/server/stylist/schemas";
import { setAccentAction } from "./actions";

type Accent = (typeof accentSchema.options)[number];

/** S1 "My colour" (O4): swatch and page accent change at once; rolls back on failure. */
export function AccentPicker({ accent }: { accent: Accent }) {
  const { write, pending } = usePendingWrites();
  const shown = (pending.accent as Accent | undefined) ?? accent;
  const ref = useRef<HTMLDivElement>(null);
  const m = t.me;

  // The page wrapper (StaffPage) owns data-accent; follow the shown value.
  useEffect(() => {
    ref.current?.parentElement
      ?.closest("[data-accent]")
      ?.setAttribute("data-accent", shown);
  }, [shown]);

  return (
    <>
      <div ref={ref} className="flex flex-wrap gap-2">
        {accentSchema.options.map((key) => {
          const on = key === shown;
          return (
            <button
              key={key}
              type="button"
              data-accent={key}
              aria-label={m.accents[key]}
              aria-pressed={on}
              onClick={() =>
                write({
                  key: "accent",
                  value: key,
                  send: () => setAccentAction(key),
                  rollback: t.optimistic.rollback("change", m.yourColour),
                })
              }
              className="tap flex size-tap items-center justify-center rounded-pill line bg-accent font-bold"
            >
              {on && <span aria-hidden="true">✓</span>}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-3">
        <span className="flex h-slot shrink-0 items-center whitespace-nowrap rounded-pill line bg-accent px-5 font-bold">
          ✓ 16:00
        </span>
        <span className="text-small">{m.colourPreview(m.accents[shown])}</span>
        {"accent" in pending && <SavingTag />}
      </div>
    </>
  );
}
