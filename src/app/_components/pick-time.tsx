import Link from "next/link";
import { type ReactNode, ViewTransition } from "react";
import { DayChip } from "@/components/ui/day-chip";
import { Header } from "@/components/ui/header";
import { MorphCard } from "@/components/ui/morph-card";
import {
  NavPending,
  PendingLink,
  PendingRegion,
} from "@/components/ui/nav-pending";
import { Page, Title } from "@/components/ui/page";
import { BACK } from "@/components/ui/page-transition";
import { SummaryCard } from "@/components/ui/summary-card";
import { Toast } from "@/components/ui/toast";
import { bookingRules } from "@/config/booking-rules";
import { addDays, dateIn, type IsoDate } from "@/domain/time";
import { aboutTime, dateLabel, dayShort, monthName, price } from "@/lib/format";
import { instagramDm, qs } from "@/lib/links";
import { t } from "@/messages/en";
import {
  type BookingDeps,
  bookableUntil,
  findNextFree,
  loadDays,
} from "@/server/booking/bookings";
import { MonthPicker } from "./month-picker";
import { TimeGrid } from "./time-grid";

const WINDOW_DAYS = 5;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export type PickTimeQuery = {
  d?: string;
  w?: string;
  view?: string;
  m?: string;
  err?: string;
  /** Pre-selected start (ISO), from the "Next free" chip. */
  t?: string;
};

type Stylist = {
  id: string;
  slug: string;
  displayName: string;
  accent: string;
  instagramHandle: string | null;
};
type Service = {
  id: string;
  name: string;
  durationMin: number;
  longService: boolean;
  openingMin: number | null;
  priceCents: number;
  priceFrom: boolean;
};
type Mode =
  | { kind: "book"; detailsPath: string }
  | { kind: "change"; token: string; bookingId: string };

type Common = {
  stylist: Stylist;
  service: Service;
  query: PickTimeQuery;
  /** This page's path, for chip and month links. */
  path: string;
  /** Kept on every link (e.g. `ig`). */
  keep?: Record<string, string | undefined>;
  mode: Mode;
};

const linkFor =
  (path: string, keep: Record<string, string | undefined>) =>
  (p: Record<string, string | undefined>) =>
    `${path}${qs({ ...keep, ...p })}`;

/**
 * C2 / C2b shell: header, title and summary card. No DB wait, so it shows at once
 * (and the card can morph, T2). The free times go in `children`, inside Suspense.
 */
export function PickTimeShell({
  stylist,
  service,
  query,
  path,
  keep = {},
  mode,
  back,
  children,
}: Common & { back: string; children: ReactNode }) {
  const step = mode.kind === "book" ? t.pickTime.step : "";
  if (query.view === "month") {
    const link = linkFor(path, keep);
    return (
      <Page accent={stylist.accent}>
        <Header back={link({ d: query.d, w: query.w })} right={step} />
        {children}
      </Page>
    );
  }
  return (
    <Page accent={stylist.accent}>
      {query.err === "taken" && <Toast message={t.pickTime.taken} />}
      {query.err === "changed" && <Toast message={t.pickTime.changed} />}
      <Header back={back} right={step} />
      <Title>
        {mode.kind === "book" ? t.pickTime.title : t.pickTime.changeTitle}
      </Title>
      <MorphCard serviceId={service.id}>
        <SummaryCard
          action={
            mode.kind === "book" && (
              <Link
                href={back}
                transitionTypes={BACK}
                className="flex min-h-tap items-center text-small"
              >
                {t.common.change}
              </Link>
            )
          }
        >
          <b>
            {service.name} with {t.stylist.title(stylist.displayName)}
          </b>
          <span className="text-small">
            {aboutTime(service.durationMin)} ·{" "}
            {price(service.priceCents, service.priceFrom)}
          </span>
        </SummaryCard>
      </MorphCard>
      {children}
    </Page>
  );
}

/** C2 / C2b data: "Next free", day chips and free times, or the month grid. */
export async function PickTimeSlots({
  deps,
  stylist,
  service,
  query,
  path,
  keep = {},
  mode,
}: Common & { deps: BookingDeps }) {
  const today = dateIn(deps.now);
  const last = bookableUntil(deps.now);
  const clamp = (d: string | undefined, fallback: IsoDate) =>
    d && ISO_DATE.test(d)
      ? d < today
        ? today
        : d > last
          ? last
          : d
      : fallback;
  const chosen = clamp(query.d, today);
  const windowStart = clamp(query.w, chosen);
  const link = linkFor(path, keep);
  const dayQuery = {
    stylistId: stylist.id,
    service,
    excludeBookingId: mode.kind === "change" ? mode.bookingId : undefined,
    // A client change offers only instant times (decided while grilling owner-meeting-rules).
    instantOnly: mode.kind === "change",
  };
  const contact = stylist.instagramHandle && (
    <p className="m-0 text-small">
      {t.pickTime.nothingFits}{" "}
      <a href={instagramDm(stylist.instagramHandle)}>
        {t.common.contactStylist(stylist.displayName)}
      </a>
    </p>
  );

  const next = await findNextFree(deps, dayQuery);
  const nextHref =
    next && link({ d: next.date, w: next.date, t: next.start.toISOString() });

  if (query.view === "month") {
    const month =
      query.m && /^\d{4}-\d{2}$/.test(query.m) ? query.m : chosen.slice(0, 7);
    const monthStart = `${month}-01`;
    const monthEnd = addDays(`${addDays(monthStart, 31).slice(0, 7)}-01`, -1);
    const days = await loadDays(deps, {
      ...dayQuery,
      from: monthStart,
      to: monthEnd,
    });
    return (
      <MonthPicker
        month={month}
        days={days.map((d) => ({ date: d.date, status: d.status }))}
        today={today}
        last={last}
        nextFreeHref={nextHref}
        dayHref={(d) => link({ d, w: d })}
        monthHref={(m) => link({ view: "month", m, d: chosen })}
      >
        {contact}
      </MonthPicker>
    );
  }

  const windowEnd = addDays(windowStart, WINDOW_DAYS - 1);
  const days = await loadDays(deps, {
    ...dayQuery,
    from: windowStart,
    to: windowEnd,
  });
  const day = days.find((d) => d.date === chosen) ?? days[0];

  return (
    <NavPending>
      {next && nextHref && (
        <PendingLink
          href={nextHref}
          className="tap flex min-h-tap items-center justify-between gap-3 rounded-pill line px-5 no-underline hover:bg-surface"
        >
          <b>
            {next.kind === "instant" ? t.pickTime.nextFree : t.pickTime.nextAsk}
          </b>
          <span>
            {dayShort(next.date)} · {next.label}{" "}
            <span aria-hidden="true">→</span>
          </span>
        </PendingLink>
      )}

      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="label">{monthName(windowStart)}</span>
          <Link
            href={link({ view: "month", d: chosen })}
            className="flex min-h-tap items-center text-small"
          >
            {t.pickTime.pickDate}
          </Link>
        </div>
        <nav className="grid grid-cols-5 gap-1.5 text-center">
          {days.map((d) => (
            <DayChip
              key={d.date}
              date={d.date}
              status={d.status}
              chosen={d.date === day?.date}
              href={link({ d: d.date, w: windowStart })}
            />
          ))}
        </nav>
      </div>

      {day && (
        <PendingRegion label={t.loader.findingTimes}>
          {/* T4: the grid crossfades when the day changes. */}
          <ViewTransition
            key={day.date}
            name="slot-grid"
            share="grid-xfade"
            enter="grid-xfade"
            default="none"
          >
            <div className="flex flex-1 flex-col gap-4">
              <TimeGrid
                key={`${day.date}:${query.t ?? ""}`}
                initial={query.t}
                heading={t.pickTime.freeOn(dateLabel(day.date))}
                slots={day.slots.map((s) => ({
                  iso: s.start.toISOString(),
                  label: s.label,
                  ask: s.kind === "needs_approval",
                }))}
                askLegend={t.pickTime.askLegend(
                  stylist.displayName,
                  bookingRules.PENDING_HOLD_HOURS,
                )}
                dayLabel={dateLabel(day.date)}
                mode={
                  mode.kind === "book"
                    ? { kind: "book", href: `${mode.detailsPath}${qs(keep)}` }
                    : { kind: "change", token: mode.token }
                }
              >
                {contact}
              </TimeGrid>
            </div>
          </ViewTransition>
        </PendingRegion>
      )}
    </NavPending>
  );
}
