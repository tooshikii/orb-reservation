"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { BottomBar, PrimaryLink } from "@/components/ui/button";
import { FORWARD } from "@/components/ui/page-transition";
import { SubmitButton } from "@/components/ui/submit-button";
import { t } from "@/messages/en";
import { rescheduleAction } from "../actions/booking";

type Props = {
  heading: string;
  dayLabel: string;
  slots: { iso: string; label: string }[];
  /** Pre-selected start (ISO); ignored unless it is one of `slots`. */
  initial?: string;
  mode: { kind: "book"; href: string } | { kind: "change"; token: string };
  /** Shown under the grid, above the pinned button. */
  children?: ReactNode;
};

/** Free times as a 3-column grid of 44px pills. Chosen: accent, bold, ✓. Then Next (book) or Move (change). */
export function TimeGrid({
  heading,
  dayLabel,
  slots,
  initial,
  mode,
  children,
}: Props) {
  const [chosen, setChosen] = useState<string | null>(
    slots.some((s) => s.iso === initial) ? (initial ?? null) : null,
  );
  const pick = slots.find((s) => s.iso === chosen);
  const withT = (href: string, iso: string) =>
    `${href}${href.includes("?") ? "&" : "?"}t=${encodeURIComponent(iso)}`;
  const next = pick && mode.kind === "book" ? withT(mode.href, pick.iso) : null;
  const router = useRouter();
  // T2 pairs only if C3 renders in its first frame: fetch it all once a slot is chosen.
  useEffect(() => {
    if (next) router.prefetch(next, { kind: "navigation" });
  }, [next, router]);

  return (
    <>
      <section className="flex flex-col gap-2.5" aria-label={heading}>
        <h2 className="label m-0 font-normal">{heading}</h2>
        {slots.length === 0 ? (
          <p className="m-0">{t.pickTime.noneThisDay}</p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {slots.map((s) => {
              const on = s.iso === chosen;
              return (
                <button
                  key={s.iso}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setChosen(s.iso)}
                  className={`tap h-slot rounded-pill line ${on ? "bg-accent font-bold" : "hover:bg-surface"}`}
                >
                  {on && "✓ "}
                  {s.label}
                </button>
              );
            })}
          </div>
        )}
        <p className="m-0 text-label text-muted">{t.common.berlinTime}</p>
      </section>
      {children}
      {pick && (
        <BottomBar>
          {mode.kind === "book" ? (
            <PrimaryLink
              href={next ?? ""}
              transitionTypes={FORWARD}
              prefetch="navigation"
              arrow={t.pickTime.next}
            >
              {dayLabel} · {pick.label}
            </PrimaryLink>
          ) : (
            <form action={rescheduleAction}>
              <input type="hidden" name="token" value={mode.token} />
              <input type="hidden" name="t" value={pick.iso} />
              <SubmitButton
                arrow={t.pickTime.move}
                pendingLabel={t.pending.moving}
              >
                {dayLabel} · {pick.label}
              </SubmitButton>
            </form>
          )}
        </BottomBar>
      )}
    </>
  );
}
