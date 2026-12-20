import { seedBookingDays, seedWeekOff } from "../src/db/seed";
import { addDays, dateIn, isoWeekday } from "../src/domain/time";

/**
 * Tue–Sat, outside the seeded week off, and not a seeded booking day.
 * Seeded bookings make some times need approval, which changes the form (email only).
 */
function isWorkingDay(d: string): boolean {
  const today = dateIn(new Date());
  const off = seedWeekOff(today);
  const { wed, thu } = seedBookingDays(today);
  return (
    ![1, 7].includes(isoWeekday(d)) &&
    (d < off.start || d >= off.end) &&
    d !== wed &&
    d !== thu
  );
}

/** First working day on or after `d`. */
function workingDayFrom(d: string): string {
  while (!isWorkingDay(d)) d = addDays(d, 1);
  return d;
}

/**
 * First Tue–Sat at least `minDays` ahead (Berlin), as YYYY-MM-DD.
 * Skips the seeded week off and booking days, so every time on it is free and instant.
 */
export function workingDayAhead(minDays: number): string {
  return workingDayFrom(addDays(dateIn(new Date()), minDays));
}

/** First working day after `d`, by the same rules as `workingDayAhead`. */
export function nextWorkingDay(d: string): string {
  return workingDayFrom(addDays(d, 1));
}
