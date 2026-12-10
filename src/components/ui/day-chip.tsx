import Link from "next/link";
import type { DayStatus } from "@/domain/availability/availability";
import { dayOfMonth, weekdayShort } from "@/lib/format";
import { t } from "@/messages/en";

/** 60px pill. Free: outline. Chosen: ink fill. Off: dashed muted, "off". Full: struck through. */
export function DayChip({
  date,
  status,
  chosen,
  href,
}: {
  date: string;
  status: DayStatus;
  chosen: boolean;
  href: string;
}) {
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
  const look = chosen ? "bg-ink text-paper" : "line hover:bg-surface";
  return (
    <Link
      href={href}
      aria-current={chosen ? "date" : undefined}
      className={`${base} ${look}`}
      scroll={false}
    >
      {weekdayShort(date)}
      <b
        className={`font-display text-display-s ${status === "full" ? "line-through" : ""}`}
      >
        {dayOfMonth(date)}
      </b>
      {status === "full" && <span className="sr-only">{t.pickTime.full}</span>}
    </Link>
  );
}
