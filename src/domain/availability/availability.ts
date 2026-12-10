/**
 * Slot rules as pure functions. Spec: docs/handoff/architecture/availability.md.
 * No DB, no network, no clock: callers pass `now`.
 */
import { formatInTimeZone } from "date-fns-tz";
import { type BookingRules, bookingRules } from "@/config/booking-rules";
import {
  addDays,
  dateIn,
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

/** Starts on the step grid from `range.start` where the whole service ends by `range.end`. */
function grid(range: Interval, durationMin: number, stepMin: number): Date[] {
  const out: Date[] = [];
  const last = range.end.getTime() - durationMin * MIN;
  for (let t = range.start.getTime(); t <= last; t += stepMin * MIN)
    out.push(new Date(t));
  return out;
}

/** Working time on one Berlin date: weekly hours (+ every-other-week), + extra, − off, − closed. */
function workingRanges(
  date: IsoDate,
  input: AvailabilityInput,
  tz: string,
): Interval[] {
  if (input.closedDates.includes(date)) return [];
  const weekday = isoWeekday(date);
  return input.workingHours
    .filter((h) => h.weekday === weekday)
    .map((h) => ({
      start: wallToUtc(date, h.startTime, tz),
      end: wallToUtc(date, h.endTime, tz),
    }));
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
