import { describe, expect, it } from "vitest";
import { seedBookingDays } from "./seed";

describe("seedBookingDays", () => {
  it.each([
    ["2026-12-20", "2026-12-23"], // Sunday: Thu is today + 4 (the e2e clash)
    ["2026-12-18", "2026-12-23"], // Friday: Thu is today + 6
    ["2026-12-22", "2026-12-30"], // Tuesday: tomorrow's Wed is skipped
  ])("from %s the bookings land on Wed %s and the Thursday after", (today, wed) => {
    const days = seedBookingDays(today);
    expect(days.wed).toBe(wed);
    expect(
      new Date(`${days.thu}T00:00Z`).getTime() -
        new Date(`${wed}T00:00Z`).getTime(),
    ).toBe(86_400_000);
  });
});
