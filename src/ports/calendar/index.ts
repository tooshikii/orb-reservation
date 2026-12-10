import { FakeCalendar } from "./fake";
import type { CalendarPort } from "./port";

export type { CalendarBooking, CalendarPort } from "./port";
export { FakeCalendar };

let instance: CalendarPort | undefined;

/** Calendar adapter picked by `CALENDAR_DRIVER` (`fake` until the Google adapter lands in build step 4). */
export function getCalendar(): CalendarPort {
  if (instance) return instance;
  const driver = process.env.CALENDAR_DRIVER ?? "fake";
  if (driver === "fake") {
    instance = new FakeCalendar();
    return instance;
  }
  throw new Error(
    `CALENDAR_DRIVER=${driver} is not built yet (build step 4). Use "fake".`,
  );
}
