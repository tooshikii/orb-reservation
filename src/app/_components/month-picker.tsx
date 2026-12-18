import Link from "next/link";
import { type ReactNode, ViewTransition } from "react";
import {
  NavPending,
  PendingLink,
  PendingRegion,
} from "@/components/ui/nav-pending";
import type { DayStatus } from "@/domain/availability/availability";
import { addDays, type IsoDate, isoWeekday } from "@/domain/time";
import { dayOfMonth, monthName } from "@/lib/format";
import { t } from "@/messages/en";

type Props = {
  month: string;
  days: { date: IsoDate; status: DayStatus }[];
  today: IsoDate;
  last: IsoDate;
  /** "Next free" quick chip; hidden when null. */
  nextFreeHref: string | null;
  dayHref: (d: IsoDate) => string;
  monthHref: (m: string) => string;
  /** Under the grid ("Contact {stylist}"). */
  children?: ReactNode;
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Static class names so Tailwind sees them. */
const COL_START = [
  "col-start-1",
  "col-start-2",
  "col-start-3",
  "col-start-4",
  "col-start-5",
  "col-start-6",
  "col-start-7",
];

/** C2b month grid. Month change keeps the old grid dimmed until the new one lands (L2). Dot: free. Grey: off. Struck: full. Past the horizon: greyed, not tappable. */
export function MonthPicker({
  month,
  days,
  today,
  last,
  nextFreeHref,
  dayHref,
  monthHref,
  children,
}: Props) {
  const first = `${month}-01`;
  const status = new Map(days.map((d) => [d.date, d.status]));
  const cells: IsoDate[] = [];
  for (let d = first; d.startsWith(month); d = addDays(d, 1)) cells.push(d);
  const prev = addDays(first, -1).slice(0, 7);
  const next = addDays(first, 32).slice(0, 7);

  return (
    <NavPending>
      <h1 className="m-0 font-display text-display-l">{t.pickDate.title}</h1>
      <div className="flex flex-wrap gap-2 line-b pb-4">
        {nextFreeHref && (
          <Link
            href={nextFreeHref}
            className="tap min-h-tap rounded-pill line px-3.5 text-small font-bold leading-[41px] no-underline"
          >
            {t.pickTime.nextFree}
          </Link>
        )}
        <Link
          href={dayHref(clampTo(addDays(today, 7), last))}
          className="tap min-h-tap rounded-pill line px-3.5 text-small leading-[41px] no-underline"
        >
          {t.pickDate.nextWeek}
        </Link>
        <Link
          href={dayHref(clampTo(addDays(today, 28), last))}
          className="tap min-h-tap rounded-pill line px-3.5 text-small leading-[41px] no-underline"
        >
          {t.pickDate.inAMonth}
        </Link>
      </div>
      <div className="flex items-center justify-between">
        {prev >= today.slice(0, 7) ? (
          <PendingLink
            href={monthHref(prev)}
            aria-label={t.pickDate.prevMonth}
            className="flex size-tap items-center"
          >
            ‹
          </PendingLink>
        ) : (
          <span className="size-tap" />
        )}
        <span className="label">{monthName(first)}</span>
        {next <= last.slice(0, 7) ? (
          <PendingLink
            href={monthHref(next)}
            aria-label={t.pickDate.nextMonth}
            className="flex size-tap items-center justify-end"
          >
            ›
          </PendingLink>
        ) : (
          <span className="size-tap" />
        )}
      </div>
      <PendingRegion label={t.loader.findingTimes}>
        {/* T4: the month grid crossfades on month change. */}
        <ViewTransition
          key={month}
          name="month-grid"
          share="grid-xfade"
          enter="grid-xfade"
          default="none"
        >
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAYS.map((w) => (
                <span
                  key={w}
                  className="text-label text-muted"
                  aria-hidden="true"
                >
                  {w[0]}
                </span>
              ))}
              {cells.map((d) => {
                const s = status.get(d);
                const start =
                  d === first ? COL_START[isoWeekday(first) - 1] : "";
                const cell = `flex h-tap flex-col items-center justify-center rounded-pill no-underline ${start}`;
                if (!s || s === "off") {
                  return (
                    <span key={d} className={`${cell} text-muted`}>
                      {dayOfMonth(d)}
                    </span>
                  );
                }
                return (
                  <Link
                    key={d}
                    href={dayHref(d)}
                    className={`${cell} tap hover:bg-surface`}
                  >
                    <span className={s === "full" ? "line-through" : ""}>
                      {dayOfMonth(d)}
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-[10px] leading-none"
                    >
                      {s === "free" ? "●" : " "}
                    </span>
                    <span className="sr-only">
                      {s === "full" ? t.pickTime.full : ""}
                    </span>
                  </Link>
                );
              })}
            </div>
            <p className="m-0 text-label text-muted">{t.pickDate.legend}</p>
            {children}
          </div>
        </ViewTransition>
      </PendingRegion>
    </NavPending>
  );
}

const clampTo = (d: IsoDate, max: IsoDate) => (d > max ? max : d);
