import { formatInTimeZone } from "date-fns-tz";
import { bookingRules } from "@/config/booking-rules";
import type { IsoDate } from "@/domain/time";

const TZ = bookingRules.TIMEZONE;
const noon = (d: IsoDate) => new Date(`${d}T12:00:00Z`);

/** "€60" or "from €180". */
export function price(cents: number, from = false): string {
  const euros =
    cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
  return `${from ? "from " : ""}€${euros}`;
}

/** "About 1 h", "About 2 h 30 min", "About 20 min". */
export function aboutTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `About ${[h && `${h} h`, m && `${m} min`].filter(Boolean).join(" ")}`;
}

/** Berlin "16:00". */
export const time = (d: Date) => formatInTimeZone(d, TZ, "HH:mm");
/** Berlin "Tue 15 Dec". */
export const day = (d: Date) => formatInTimeZone(d, TZ, "EEE d MMM");
/** Berlin "Tue 15 Dec, 16:00". */
export const dayTime = (d: Date) => `${day(d)}, ${time(d)}`;

/** For calendar dates: "TUE", "15", "December", "Tue 15 Dec". */
export const weekdayShort = (d: IsoDate) =>
  formatInTimeZone(noon(d), "UTC", "EEE").toUpperCase();
export const dayOfMonth = (d: IsoDate) => formatInTimeZone(noon(d), "UTC", "d");
export const monthName = (d: IsoDate) =>
  formatInTimeZone(noon(d), "UTC", "MMMM");
/** "Tue 15". */
export const dayShort = (d: IsoDate) =>
  formatInTimeZone(noon(d), "UTC", "EEE d");
export const dateLabel = (d: IsoDate) =>
  formatInTimeZone(noon(d), "UTC", "EEE d MMM");
