import { describe, expect, it } from "vitest";
import { wallToUtc } from "@/domain/time";
import { availability } from "./availability";
import { calendarBlocks, type EventBooking } from "./calendar-blocks";
import { input } from "./fixtures";

const tue = (time: string) => wallToUtc("2027-03-02", time);
const bleach: EventBooking = {
  longService: true,
  openingMin: 60,
  cancelled: false,
};
const cut: EventBooking = { cancelled: false };

describe("calendarBlocks", () => {
  it("other events are hard", () => {
    expect(
      calendarBlocks([{ start: tue("09:00"), end: tue("10:00") }], new Map()),
    ).toEqual([{ start: tue("09:00"), end: tue("10:00"), kind: "hard" }]);
  });

  it("splits an app long-service event from its Google start", () => {
    const ev = { start: tue("10:30"), end: tue("13:30"), bookingId: "b1" };
    expect(calendarBlocks([ev], new Map([["b1", bleach]]))).toEqual([
      { start: tue("10:30"), end: tue("11:30"), kind: "hard", bookingId: "b1" },
      { start: tue("11:30"), end: tue("13:30"), kind: "soft", bookingId: "b1" },
    ]);
  });

  it("leaves out cancelled and excluded bookings; unknown ids are hard", () => {
    const evs = [
      { start: tue("10:00"), end: tue("11:00"), bookingId: "gone" },
      { start: tue("12:00"), end: tue("13:00"), bookingId: "self" },
      { start: tue("14:00"), end: tue("15:00"), bookingId: "stale" },
    ];
    const known = new Map([
      ["gone", { ...cut, cancelled: true }],
      ["self", cut],
    ]);
    expect(calendarBlocks(evs, known, "self")).toEqual([
      { start: tue("14:00"), end: tue("15:00"), kind: "hard" },
    ]);
  });

  it("a cut event stretched by 30 min in Google blocks the extra time", () => {
    const ev = { start: tue("10:00"), end: tue("11:30"), bookingId: "b1" };
    const day = availability(
      input({ busy: calendarBlocks([ev], new Map([["b1", cut]])) }),
    )[0];
    const labels = day.slots.map((s) => s.label);
    expect(labels).not.toContain("11:00");
    expect(labels).toContain("11:30");
  });
});
