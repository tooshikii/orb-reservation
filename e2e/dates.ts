import { seedWeekOff } from "../src/db/seed";
import { addDays, dateIn, isoWeekday } from "../src/domain/time";

/**
 * First Tue–Sat at least `minDays` ahead (Berlin), as YYYY-MM-DD.
 * Skips the seeded week off, so a date never lands where nothing is free.
 */
export function workingDayAhead(minDays: number): string {
  const today = dateIn(new Date());
  const off = seedWeekOff(today);
  let d = addDays(today, minDays);
  while ([1, 7].includes(isoWeekday(d)) || (d >= off.start && d < off.end))
    d = addDays(d, 1);
  return d;
}
