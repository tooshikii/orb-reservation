import { seedWeekOff } from "../src/db/seed";
import { addDays, dateIn, isoWeekday } from "../src/domain/time";

/** Tue–Sat and outside the seeded week off. */
function isWorkingDay(d: string): boolean {
  const off = seedWeekOff(dateIn(new Date()));
  return ![1, 7].includes(isoWeekday(d)) && (d < off.start || d >= off.end);
}

/** First working day on or after `d`. */
function workingDayFrom(d: string): string {
  while (!isWorkingDay(d)) d = addDays(d, 1);
  return d;
}

/**
 * First Tue–Sat at least `minDays` ahead (Berlin), as YYYY-MM-DD.
 * Skips the seeded week off, so a date never lands where nothing is free.
 */
export function workingDayAhead(minDays: number): string {
  return workingDayFrom(addDays(dateIn(new Date()), minDays));
}

/** First working day after `d`, by the same rules as `workingDayAhead`. */
export function nextWorkingDay(d: string): string {
  return workingDayFrom(addDays(d, 1));
}
