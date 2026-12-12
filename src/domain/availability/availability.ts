/**
 * Slot rules as pure functions. Spec: docs/handoff/architecture/availability.md.
 * No DB, no network, no clock: callers pass `now`.
 */
import { formatInTimeZone } from "date-fns-tz";
import { type BookingRules, bookingRules } from "@/config/booking-rules";
import {
  addDays,
  dateIn,
  daysBetween,
  type IsoDate,
  isoWeekday,
  type WallTime,
  wallToUtc,
} from "@/domain/time";
import { busyParts } from "./busy-parts";
import type { Interval, ServiceTiming } from "./types";

const MIN = 60_000;
const HOUR = 60 * MIN;
const WEEK = 7 * 24 * HOUR;

export type WorkingHoursRule = {
  weekday: number;
  startTime: WallTime;
  endTime: WallTime;
  everyOtherWeek?: boolean;
  anchorDate?: IsoDate | null;
};

export type TimeOffEntry = Interval & { kind: "off" | "extra" };

export type AvailabilityInput = {
  service: ServiceTiming;
  /** First and last Berlin date to show, inclusive. */
  from: IsoDate;
  to: IsoDate;
  now: Date;
  workingHours: WorkingHoursRule[];
  timeOff: TimeOffEntry[];
  closedDates: IsoDate[];
  /** This stylist's existing `booking_block` ranges. */
  bookingBlocks: Interval[];
  /** Google Calendar busy intervals. */
  busy: Interval[];
  rules?: Partial<BookingRules>;
};

export type Slot = { start: Date; label: string };
export type DayStatus = "free" | "off" | "full";
export type DayAvailability = {
  date: IsoDate;
  status: DayStatus;
  slots: Slot[];
};

/**
 * Free start times per day. Leaves out days before today or at/after the horizon.
 * A day is `off` with no working time, `full` with working time but no slot.
 */
export function availability(input: AvailabilityInput): DayAvailability[] {
  const rules = { ...bookingRules, ...input.rules };
  const earliest = new Date(
    input.now.getTime() + rules.MIN_NOTICE_HOURS * HOUR,
  );
  const horizon = new Date(input.now.getTime() + rules.HORIZON_WEEKS * WEEK);
  const today = dateIn(input.now, rules.TIMEZONE);
  const lastDay = dateIn(new Date(horizon.getTime() - 1), rules.TIMEZONE);
  const taken = [
    ...input.bookingBlocks.map((b) => widen(b, rules.BUFFER_MINUTES)),
    ...input.busy,
  ];

  const days: DayAvailability[] = [];
  for (
    let date = maxDate(input.from, today);
    date <= input.to && date <= lastDay;
    date = addDays(date, 1)
  ) {
    const ranges = workingRanges(date, input, rules.TIMEZONE);
    if (ranges.length === 0) {
      days.push({ date, status: "off", slots: [] });
      continue;
    }
    const slots: Slot[] = [];
    for (const range of ranges) {
      for (const start of grid(
        range,
        input.service.durationMin,
        rules.SLOT_STEP_MINUTES,
      )) {
        if (start < earliest || start >= horizon) continue;
        if (
          busyParts(start, input.service).some((part) =>
            taken.some((t) => overlaps(part, t)),
          )
        )
          continue;
        slots.push({
          start,
          label: formatInTimeZone(start, rules.TIMEZONE, "HH:mm"),
        });
      }
    }
    days.push({ date, status: slots.length ? "free" : "full", slots });
  }
  return days;
}

/**
 * "Next free" chip: the earliest offered start from now to the horizon, or null.
 * Ignores `from`/`to`; checks one day at a time and stops at the first hit.
 */
export function nextFree(
  input: AvailabilityInput,
): (Slot & { date: IsoDate }) | null {
  const rules = { ...bookingRules, ...input.rules };
  const horizon = new Date(input.now.getTime() + rules.HORIZON_WEEKS * WEEK);
  const lastDay = dateIn(new Date(horizon.getTime() - 1), rules.TIMEZONE);
  for (
    let date = dateIn(input.now, rules.TIMEZONE);
    date <= lastDay;
    date = addDays(date, 1)
  ) {
    const [day] = availability({ ...input, from: date, to: date });
    const first = day?.slots[0];
    if (first) return { date, ...first };
  }
  return null;
}

/** True if `start` is one of the offered slots on its own Berlin day. Use before saving a booking. */
export function isStartOffered(input: AvailabilityInput, start: Date): boolean {
  const date = dateIn(start, input.rules?.TIMEZONE ?? bookingRules.TIMEZONE);
  const [day] = availability({ ...input, from: date, to: date });
  return day?.slots.some((s) => s.start.getTime() === start.getTime()) ?? false;
}

/**
 * Stylist "Squeeze in at another time anyway" (S6): skips rules 1 to 3 and Google busy time.
 * Only the booking-block overlap applies, as in the DB constraint (no buffer).
 */
export function canSqueezeIn(args: {
  start: Date;
  service: ServiceTiming;
  bookingBlocks: Interval[];
}): boolean {
  return !busyParts(args.start, args.service).some((part) =>
    args.bookingBlocks.some((b) => overlaps(part, b)),
  );
}

/** Starts on the step grid from `range.start` where the whole service ends by `range.end`. */
function grid(range: Interval, durationMin: number, stepMin: number): Date[] {
  const out: Date[] = [];
  const last = range.end.getTime() - durationMin * MIN;
  for (let t = range.start.getTime(); t <= last; t += stepMin * MIN)
    out.push(new Date(t));
  return out;
}

/** What makes up working time. */
export type Schedule = Pick<
  AvailabilityInput,
  "workingHours" | "timeOff" | "closedDates"
>;

/**
 * S4/S5: ids of bookings with a block outside working time
 * (after an hours or time-off change). Never moves anything.
 */
export function outsideWorkingTime(
  schedule: Schedule,
  bookings: { id: string; blocks: Interval[] }[],
  tz: string = bookingRules.TIMEZONE,
): string[] {
  const inside = (b: Interval) =>
    workingRanges(dateIn(b.start, tz), schedule, tz).some(
      (r) => r.start <= b.start && b.end <= r.end,
    );
  return bookings.filter((x) => !x.blocks.every(inside)).map((x) => x.id);
}

/** Working time on one Berlin date: weekly hours (+ every-other-week), + extra, − off, − closed. */
function workingRanges(date: IsoDate, input: Schedule, tz: string): Interval[] {
  if (input.closedDates.includes(date)) return [];
  const day = {
    start: wallToUtc(date, "00:00", tz),
    end: wallToUtc(addDays(date, 1), "00:00", tz),
  };
  const weekday = isoWeekday(date);

  const weekly = input.workingHours
    .filter((h) => h.weekday === weekday && inWeek(h, date))
    .map((h) => ({
      start: wallToUtc(date, h.startTime, tz),
      end: wallToUtc(date, h.endTime, tz),
    }));
  const extra = input.timeOff
    .filter((t) => t.kind === "extra")
    .flatMap((t) => clip(t, day));
  const off = input.timeOff.filter((t) => t.kind === "off");

  return off.reduce(
    (ranges, o) => ranges.flatMap((r) => subtract(r, o)),
    merge([...weekly, ...extra]),
  );
}

/** Every-other-week rows count only in weeks an even number of weeks from the anchor's week. */
function inWeek(h: WorkingHoursRule, date: IsoDate): boolean {
  if (!h.everyOtherWeek || !h.anchorDate) return true;
  const weeks = daysBetween(mondayOf(h.anchorDate), mondayOf(date)) / 7;
  return weeks % 2 === 0;
}

const mondayOf = (date: IsoDate) => addDays(date, 1 - isoWeekday(date));

function clip(i: Interval, to: Interval): Interval[] {
  const start = i.start > to.start ? i.start : to.start;
  const end = i.end < to.end ? i.end : to.end;
  return start < end ? [{ start, end }] : [];
}

/** Sorts and joins overlapping or touching ranges. */
function merge(ranges: Interval[]): Interval[] {
  const sorted = [...ranges].sort(
    (a, b) => a.start.getTime() - b.start.getTime(),
  );
  const out: Interval[] = [];
  for (const r of sorted) {
    const last = out.at(-1);
    if (last && r.start <= last.end) {
      if (r.end > last.end) last.end = r.end;
    } else out.push({ ...r });
  }
  return out;
}

function subtract(r: Interval, cut: Interval): Interval[] {
  if (!overlaps(r, cut)) return [r];
  const out: Interval[] = [];
  if (r.start < cut.start) out.push({ start: r.start, end: cut.start });
  if (cut.end < r.end) out.push({ start: cut.end, end: r.end });
  return out;
}

/** Half-open overlap: touching ends do not overlap. */
export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

function widen(i: Interval, minutes: number): Interval {
  if (!minutes) return i;
  return {
    start: new Date(i.start.getTime() - minutes * MIN),
    end: new Date(i.end.getTime() + minutes * MIN),
  };
}

const maxDate = (a: IsoDate, b: IsoDate) => (a > b ? a : b);
