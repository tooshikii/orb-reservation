import { describe, expect, it } from "vitest";
import { wallToUtc } from "@/domain/time";
import { availability, type DayAvailability } from "./availability";
import { input, services } from "./fixtures";

const labels = (day: DayAvailability | undefined) =>
  day?.slots.map((s) => s.label) ?? [];
const only = (days: DayAvailability[]) => {
  expect(days).toHaveLength(1);
  return days[0];
};

describe("rule 1: 30-minute grid from the start of each working range", () => {
  it("offers every 30 minutes from opening", () => {
    const day = only(availability(input()));
    expect(labels(day).slice(0, 4)).toEqual([
      "10:00",
      "10:30",
      "11:00",
      "11:30",
    ]);
    expect(day.slots).toHaveLength(17); // 10:00 … 18:00
  });

  it("starts the grid at each range's own start", () => {
    const day = only(
      availability(
        input({
          workingHours: [{ weekday: 2, startTime: "10:15", endTime: "12:00" }],
        }),
      ),
    );
    expect(labels(day)).toEqual(["10:15", "10:45"]);
  });

  it("returns UTC instants with Berlin labels", () => {
    const day = only(availability(input()));
    expect(day.slots[0].start).toEqual(new Date("2027-03-02T09:00:00Z"));
  });
});

describe("rule 3: the whole service sits inside one working range", () => {
  it("shows the last slot only if the service ends by closing", () => {
    const day = only(availability(input({ service: services.bleach })));
    expect(labels(day).at(-1)).toBe("16:30"); // 16:30 + 2 h 30 = 19:00
  });

  it("never spans the break in a split shift", () => {
    const day = only(
      availability(
        input({
          workingHours: [
            { weekday: 2, startTime: "10:00", endTime: "14:00" },
            { weekday: 2, startTime: "16:00", endTime: "20:00" },
          ],
        }),
      ),
    );
    expect(labels(day)).toEqual([
      ...["10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "13:00"],
      ...["16:00", "16:30", "17:00", "17:30", "18:00", "18:30", "19:00"],
    ]);
  });
});

describe("rule 5: day status", () => {
  it("marks a day without working hours as off", () => {
    const days = availability(input({ from: "2027-03-01", to: "2027-03-02" }));
    expect(days.map((d) => [d.date, d.status])).toEqual([
      ["2027-03-01", "off"],
      ["2027-03-02", "free"],
    ]);
  });

  it("marks a working day with no fitting slot as full", () => {
    const allDay = {
      start: wallToUtc("2027-03-02", "10:00"),
      end: wallToUtc("2027-03-02", "19:00"),
    };
    const day = only(availability(input({ bookingBlocks: [allDay] })));
    expect(day.status).toBe("full");
    expect(day.slots).toEqual([]);
  });
});

describe("rule 2: 12 h notice and 8-week horizon", () => {
  it("hides slots less than 12 h ahead", () => {
    const now = wallToUtc("2027-03-01", "22:30"); // + 12 h = Tue 10:30
    expect(labels(only(availability(input({ now }))))[0]).toBe("10:30");
  });

  it("marks a working day inside the notice period as full", () => {
    const now = wallToUtc("2027-03-02", "08:00");
    expect(only(availability(input({ now }))).status).toBe("full");
  });

  it("hides slots at or past 8 weeks ahead and leaves out days beyond", () => {
    const now = wallToUtc("2027-03-02", "09:00"); // horizon Tue 2027-04-27 10:00 (CEST)
    const days = availability(
      input({ now, from: "2027-04-27", to: "2027-04-30" }),
    );
    expect(days.map((d) => d.date)).toEqual(["2027-04-27"]);
    expect(labels(days[0])).toEqual([]);
    expect(days[0].status).toBe("full");
  });

  it("offers the last slot before the horizon", () => {
    // 10:00 CET + 8 weeks = 11:00 CEST: the clocks go forward in between.
    const now = wallToUtc("2027-03-02", "10:00");
    const days = availability(
      input({ now, from: "2027-04-27", to: "2027-04-27" }),
    );
    expect(labels(days[0])).toEqual(["10:00", "10:30"]);
  });

  it("leaves out days before today", () => {
    const days = availability(input({ from: "2027-02-27", to: "2027-03-01" }));
    expect(days.map((d) => d.date)).toEqual(["2027-03-01"]);
  });
});

describe("rule 4: busy parts never overlap bookings or Google busy time", () => {
  const tue = (time: string) => wallToUtc("2027-03-02", time);
  const block = (from: string, to: string) => ({
    start: tue(from),
    end: tue(to),
  });

  it("hides starts that would overlap a booking block", () => {
    const day = only(
      availability(input({ bookingBlocks: [block("11:00", "12:00")] })),
    );
    expect(labels(day).slice(0, 3)).toEqual(["10:00", "12:00", "12:30"]);
  });

  it("hides starts that would overlap a Google busy interval", () => {
    const day = only(availability(input({ busy: [block("11:00", "12:00")] })));
    expect(labels(day).slice(0, 3)).toEqual(["10:00", "12:00", "12:30"]);
  });

  it("fits a short service inside another booking's processing gap", () => {
    // Bleach + tone at 10:00: busy 10:00–11:00 and 11:45–12:30, gap 11:00–11:45.
    const bleachBlocks = [block("10:00", "11:00"), block("11:45", "12:30")];
    const trim = only(
      availability(
        input({ service: services.trim, bookingBlocks: bleachBlocks }),
      ),
    );
    expect(labels(trim)).toContain("11:00");
    expect(labels(trim)).not.toContain("11:30"); // would end 11:50, inside the second part
    const cut = only(
      availability(
        input({ service: services.cut, bookingBlocks: bleachBlocks }),
      ),
    );
    expect(labels(cut)).not.toContain("11:00");
  });

  it("lets a new gap service wrap around an existing short booking", () => {
    const day = only(
      availability(
        input({
          service: services.bleach,
          bookingBlocks: [block("11:00", "11:30")],
        }),
      ),
    );
    expect(labels(day)).toContain("10:00");
    expect(labels(day)).not.toContain("10:30"); // second part 12:15–13:00 is fine, first 10:30–11:30 is not
  });

  it("keeps BUFFER_MINUTES around booking blocks, not around Google busy time", () => {
    const rules = { BUFFER_MINUTES: 15 };
    const withBlock = only(
      availability(input({ rules, bookingBlocks: [block("11:00", "12:00")] })),
    );
    expect(labels(withBlock).slice(0, 2)).toEqual(["12:30", "13:00"]);
    const withBusy = only(
      availability(input({ rules, busy: [block("11:00", "12:00")] })),
    );
    expect(labels(withBusy).slice(0, 2)).toEqual(["10:00", "12:00"]);
  });
});
