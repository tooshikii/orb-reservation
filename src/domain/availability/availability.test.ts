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
    expect(labels(day).at(-1)).toBe("16:00"); // 16:00 + 3 h = 19:00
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
      kind: "hard" as const,
    };
    const day = only(availability(input({ bookingBlocks: [allDay] })));
    expect(day.status).toBe("full");
    expect(day.slots).toEqual([]);
  });
});

describe("rule 2: 12 h notice and 12-week horizon", () => {
  it("hides slots less than 12 h ahead", () => {
    const now = wallToUtc("2027-03-01", "22:30"); // + 12 h = Tue 10:30
    expect(labels(only(availability(input({ now }))))[0]).toBe("10:30");
  });

  it("marks a working day inside the notice period as full", () => {
    const now = wallToUtc("2027-03-02", "08:00");
    expect(only(availability(input({ now }))).status).toBe("full");
  });

  it("hides slots at or past 12 weeks ahead and leaves out days beyond", () => {
    const now = wallToUtc("2027-03-02", "09:00"); // horizon Tue 2027-05-25 10:00 (CEST)
    const days = availability(
      input({ now, from: "2027-05-25", to: "2027-05-28" }),
    );
    expect(days.map((d) => d.date)).toEqual(["2027-05-25"]);
    expect(labels(days[0])).toEqual([]);
    expect(days[0].status).toBe("full");
  });

  it("offers the last slot before the horizon", () => {
    // 10:00 CET + 12 weeks = 11:00 CEST: the clocks go forward on 28 March in between.
    const now = wallToUtc("2027-03-02", "10:00");
    const days = availability(
      input({ now, from: "2027-05-25", to: "2027-05-25" }),
    );
    expect(labels(days[0])).toEqual(["10:00", "10:30"]);
  });

  it("leaves out days before today", () => {
    const days = availability(input({ from: "2027-02-27", to: "2027-03-01" }));
    expect(days.map((d) => d.date)).toEqual(["2027-03-01"]);
  });
});

describe("rule 4: hard parts never overlap hard time", () => {
  const tue = (time: string) => wallToUtc("2027-03-02", time);
  const block = (from: string, to: string, kind: "hard" | "soft" = "hard") => ({
    start: tue(from),
    end: tue(to),
    kind,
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

describe("rules 5 and 6: long services, hard and soft time", () => {
  const tue = (time: string) => wallToUtc("2027-03-02", time);
  // Bleach + tone at 10:00, 3 h, opening 60 min: hard 10–11, soft 11–13.
  const bleachAt10 = [
    { start: tue("10:00"), end: tue("11:00"), kind: "hard" as const },
    { start: tue("11:00"), end: tue("13:00"), kind: "soft" as const },
  ];
  const kindAt = (day: DayAvailability, label: string) =>
    day.slots.find((s) => s.label === label)?.kind ?? null;

  it("offers a cut inside the soft part as needs_approval", () => {
    const day = only(availability(input({ bookingBlocks: bleachAt10 })));
    expect(kindAt(day, "11:30")).toBe("needs_approval");
    expect(kindAt(day, "12:30")).toBe("needs_approval"); // 12:30–13:30 still touches soft
    expect(kindAt(day, "13:00")).toBe("instant");
  });

  it("does not offer a cut that cuts into the opening", () => {
    const day = only(availability(input({ bookingBlocks: bleachAt10 })));
    expect(kindAt(day, "10:00")).toBeNull();
    expect(kindAt(day, "10:30")).toBeNull();
  });

  it("offers a bleach whose soft part covers an existing cut as needs_approval", () => {
    const cut = [
      { start: tue("11:30"), end: tue("12:30"), kind: "hard" as const },
    ];
    const day = only(
      availability(input({ service: services.bleach, bookingBlocks: cut })),
    );
    expect(kindAt(day, "10:00")).toBe("needs_approval");
    expect(kindAt(day, "11:00")).toBeNull(); // opening 11–12 hits the cut
    expect(kindAt(day, "12:30")).toBe("instant");
  });

  it("treats a Busy Google event under the new soft part as needs_approval", () => {
    const dentist = [
      { start: tue("11:30"), end: tue("12:00"), kind: "hard" as const },
    ];
    const day = only(
      availability(input({ service: services.bleach, busy: dentist })),
    );
    expect(kindAt(day, "10:00")).toBe("needs_approval");
  });

  it("lets two soft parts overlap without approval", () => {
    const day = only(
      availability(
        input({ service: services.bleach, bookingBlocks: bleachAt10 }),
      ),
    );
    // 11:00 opening 11–12 hits soft 11–13 → approval; soft over soft alone is fine.
    expect(kindAt(day, "11:00")).toBe("needs_approval");
    const soft = [
      { start: tue("11:00"), end: tue("13:00"), kind: "soft" as const },
    ];
    const later = only(
      availability(input({ service: services.bleach, bookingBlocks: soft })),
    );
    expect(kindAt(later, "13:00")).toBe("instant");
  });

  it("instantOnly leaves out needs_approval times (client reschedule)", () => {
    const day = only(
      availability(input({ bookingBlocks: bleachAt10, instantOnly: true })),
    );
    expect(labels(day)).not.toContain("11:30");
    expect(labels(day)).toContain("13:00");
  });
});

describe("rule 3: time off, extra hours, closed dates, every other week", () => {
  const at = (date: string, time: string) => wallToUtc(date, time);
  const entry = (
    kind: "off" | "extra",
    date: string,
    from: string,
    to: string,
    toDate = date,
  ) => ({
    kind,
    start: at(date, from),
    end: at(toDate, to),
  });

  it("marks a whole day off as off", () => {
    const timeOff = [
      entry("off", "2027-03-03", "00:00", "00:00", "2027-03-04"),
    ];
    const days = availability(
      input({ from: "2027-03-02", to: "2027-03-04", timeOff }),
    );
    expect(days.map((d) => d.status)).toEqual(["free", "off", "free"]);
  });

  it("splits the day around part-day time off", () => {
    const day = only(
      availability(
        input({ timeOff: [entry("off", "2027-03-02", "12:00", "13:00")] }),
      ),
    );
    expect(labels(day)).toEqual([
      ...["10:00", "10:30", "11:00"],
      ...[
        "13:00",
        "13:30",
        "14:00",
        "14:30",
        "15:00",
        "15:30",
        "16:00",
        "16:30",
        "17:00",
        "17:30",
        "18:00",
      ],
    ]);
  });

  it("turns a non-working day into a working day with extra hours", () => {
    const timeOff = [entry("extra", "2027-03-01", "10:00", "14:00")];
    const day = only(
      availability(
        input({
          now: wallToUtc("2027-02-28", "09:00"),
          from: "2027-03-01",
          to: "2027-03-01",
          timeOff,
        }),
      ),
    );
    expect(day.status).toBe("free");
    expect(labels(day)).toEqual([
      "10:00",
      "10:30",
      "11:00",
      "11:30",
      "12:00",
      "12:30",
      "13:00",
    ]);
  });

  it("joins extra hours that touch weekly hours into one range", () => {
    const day = only(
      availability(
        input({ timeOff: [entry("extra", "2027-03-02", "19:00", "21:00")] }),
      ),
    );
    expect(labels(day)).toContain("18:30"); // 18:30–19:30 crosses the old closing time
    expect(labels(day).at(-1)).toBe("20:00");
  });

  it("closes every stylist on a salon closed date, extra hours included", () => {
    const timeOff = [entry("extra", "2027-03-02", "08:00", "10:00")];
    const day = only(
      availability(input({ closedDates: ["2027-03-02"], timeOff })),
    );
    expect(day.status).toBe("off");
  });

  it("applies every-other-week hours only in weeks counted from the anchor", () => {
    const workingHours = [
      {
        weekday: 4,
        startTime: "10:00",
        endTime: "19:00",
        everyOtherWeek: true,
        anchorDate: "2027-03-04",
      },
    ];
    const days = availability(
      input({ workingHours, from: "2027-03-01", to: "2027-03-31" }),
    );
    const thursdays = days.filter((d) =>
      ["2027-03-04", "2027-03-11", "2027-03-18", "2027-03-25"].includes(d.date),
    );
    expect(thursdays.map((d) => d.status)).toEqual([
      "free",
      "off",
      "free",
      "off",
    ]);
  });

  it("counts every-other-week weeks before the anchor too", () => {
    const workingHours = [
      {
        weekday: 4,
        startTime: "10:00",
        endTime: "19:00",
        everyOtherWeek: true,
        anchorDate: "2027-03-18",
      },
    ];
    const days = availability(
      input({ workingHours, from: "2027-03-04", to: "2027-03-11" }),
    );
    expect(days.filter((d) => d.status === "free").map((d) => d.date)).toEqual([
      "2027-03-04",
    ]);
  });
});

describe("time zones: wall-clock hours across clock changes", () => {
  const firstSlot = (date: string, now: Date) =>
    availability(input({ now, from: date, to: date }))[0].slots[0].start;

  it("keeps 10:00 opening across the March change (27–28 Mar 2027)", () => {
    const now = wallToUtc("2027-03-20", "09:00");
    expect(firstSlot("2027-03-23", now)).toEqual(
      new Date("2027-03-23T09:00:00Z"),
    ); // CET
    expect(firstSlot("2027-03-30", now)).toEqual(
      new Date("2027-03-30T08:00:00Z"),
    ); // CEST
  });

  it("keeps 10:00 opening across the October change (30–31 Oct 2027)", () => {
    const now = wallToUtc("2027-10-20", "09:00");
    expect(firstSlot("2027-10-26", now)).toEqual(
      new Date("2027-10-26T08:00:00Z"),
    ); // CEST
    expect(firstSlot("2027-11-02", now)).toEqual(
      new Date("2027-11-02T09:00:00Z"),
    ); // CET
  });

  it("labels slots in Berlin time on both sides", () => {
    const now = wallToUtc("2027-10-20", "09:00");
    const days = availability(
      input({ now, from: "2027-10-26", to: "2027-11-02" }),
    );
    const firstLabels = days
      .filter((d) => d.status === "free")
      .map((d) => d.slots[0].label);
    expect(new Set(firstLabels)).toEqual(new Set(["10:00"]));
  });
});
