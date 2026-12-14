"use client";

import type { DayStatus } from "@/domain/availability/availability";
import { dayOfMonth, weekdayShort } from "@/lib/format";
import { t } from "@/messages/en";
import { PendingLink, useNavTarget } from "./nav-pending";

/**
 * 60px pill. Free: outline. Chosen: ink fill. Off: dashed muted, "off". Full: struck through.
 * Inside `NavPending` the tapped chip turns chosen at once (L2).
 */
export function DayChip({
  date,
  status,
  chosen,
  href,
  transitionTypes,
}: {
  date: string;
  status: DayStatus;
  chosen: boolean;
  href: string;
  transitionTypes?: string[];
}) {
  const target = useNavTarget();
  const on = target ? target === href : chosen;
  const base =
    "tap flex h-chip flex-col items-center justify-center rounded-pill text-[12px] no-underline";
  if (status === "off") {
    return (
      <span className={`${base} line-dashed text-muted`}>
        {weekdayShort(date)}
        <span>{t.pickTime.off}</span>
      </span>
    );
  }
  const look = on ? "bg-ink text-paper" : "line hover:bg-surface";
  return (
    <PendingLink
      href={href}
      aria-current={on ? "date" : undefined}
      className={`${base} ${look}`}
      transitionTypes={transitionTypes}
    >
      {weekdayShort(date)}
      <b
        className={`font-display text-display-s ${status === "full" ? "line-through" : ""}`}
      >
        {dayOfMonth(date)}
      </b>
      {status === "full" && <span className="sr-only">{t.pickTime.full}</span>}
    </PendingLink>
  );
}
