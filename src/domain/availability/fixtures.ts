import type { AvailabilityInput, WorkingHoursRule } from "./availability";

/** Sei's seed hours: Tuesday to Saturday, 10:00 to 19:00. */
export const seiHours: WorkingHoursRule[] = [2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  startTime: "10:00",
  endTime: "19:00",
}));

export const services = {
  trim: { durationMin: 20 },
  cut: { durationMin: 60 },
  /** 3 h, opening 60 min: hard for the first hour, soft after. */
  bleach: { durationMin: 180, longService: true, openingMin: 60 },
};

/** Monday 2027-03-01, 09:00 Berlin. Tuesday 2027-03-02 is the first working day. */
export const NOW = new Date("2027-03-01T08:00:00Z");

export function input(
  overrides: Partial<AvailabilityInput> = {},
): AvailabilityInput {
  return {
    service: services.cut,
    from: "2027-03-02",
    to: "2027-03-02",
    now: NOW,
    workingHours: seiHours,
    timeOff: [],
    closedDates: [],
    bookingBlocks: [],
    busy: [],
    ...overrides,
  };
}
