import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { bookingRules } from "@/config/booking-rules";

/** Calendar date `YYYY-MM-DD`, no time zone. */
export type IsoDate = string;
/** Wall-clock time `HH:mm` or `HH:mm:ss`. */
export type WallTime = string;

/** One hour in ms. */
export const HOUR_MS = 3_600_000;
const DAY = 86_400_000;

/** The UTC instant of a Berlin wall-clock time on a date. */
export function wallToUtc(
  date: IsoDate,
  time: WallTime,
  tz: string = bookingRules.TIMEZONE,
): Date {
  return fromZonedTime(
    `${date}T${time.length === 5 ? `${time}:00` : time}`,
    tz,
  );
}

/** The Berlin calendar date of an instant. */
export function dateIn(
  instant: Date,
  tz: string = bookingRules.TIMEZONE,
): IsoDate {
  return formatInTimeZone(instant, tz, "yyyy-MM-dd");
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY)
    .toISOString()
    .slice(0, 10);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: IsoDate): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
}

/** Whole days from `a` to `b`. */
export function daysBetween(a: IsoDate, b: IsoDate): number {
  return Math.round(
    (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY,
  );
}
