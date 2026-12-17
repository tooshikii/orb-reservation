import { describe, expect, it } from "vitest";
import { wallToUtc } from "@/domain/time";
import { outsideWorkingTime } from "./availability";
import { seiHours } from "./fixtures";

const at = (date: string, time: string) => wallToUtc(date, time);
const block = (date: string, from: string, to: string) => ({
  start: at(date, from),
  end: at(date, to),
});
const schedule = {
  workingHours: seiHours,
  timeOff: [],
  closedDates: [],
};

describe("outsideWorkingTime (S4, S5 warnings)", () => {
  it("keeps bookings inside working hours", () => {
    const bookings = [
      { id: "a", blocks: [block("2027-03-02", "10:00", "11:00")] },
    ];
    expect(outsideWorkingTime(schedule, bookings)).toEqual([]);
  });

  it("flags a booking on a day off", () => {
    // Monday is off for Sei.
    const bookings = [
      { id: "a", blocks: [block("2027-03-01", "10:00", "11:00")] },
    ];
    expect(outsideWorkingTime(schedule, bookings)).toEqual(["a"]);
  });

  it("flags a booking that runs past closing", () => {
    const bookings = [
      { id: "a", blocks: [block("2027-03-02", "18:30", "19:30")] },
    ];
    expect(outsideWorkingTime(schedule, bookings)).toEqual(["a"]);
  });

  it("checks each block of a long-service booking", () => {
    const bookings = [
      {
        id: "a",
        blocks: [
          block("2027-03-02", "17:00", "18:00"),
          block("2027-03-02", "18:45", "19:30"),
        ],
      },
    ];
    expect(outsideWorkingTime(schedule, bookings)).toEqual(["a"]);
  });

  it("flags a booking inside time off", () => {
    const bookings = [
      { id: "a", blocks: [block("2027-03-02", "12:00", "13:00")] },
    ];
    const timeOff = [
      { kind: "off" as const, ...block("2027-03-02", "11:00", "15:00") },
    ];
    expect(outsideWorkingTime({ ...schedule, timeOff }, bookings)).toEqual([
      "a",
    ]);
  });

  it("keeps a booking inside extra hours", () => {
    const bookings = [
      { id: "a", blocks: [block("2027-03-01", "12:00", "13:00")] },
    ];
    const timeOff = [
      { kind: "extra" as const, ...block("2027-03-01", "11:00", "15:00") },
    ];
    expect(outsideWorkingTime({ ...schedule, timeOff }, bookings)).toEqual([]);
  });

  it("flags a booking on a salon closed day", () => {
    const bookings = [
      { id: "a", blocks: [block("2027-03-02", "10:00", "11:00")] },
    ];
    expect(
      outsideWorkingTime(
        { ...schedule, closedDates: ["2027-03-02"] },
        bookings,
      ),
    ).toEqual(["a"]);
  });

  it("spans split shifts only inside a range", () => {
    const split = [
      { weekday: 2, startTime: "10:00", endTime: "14:00" },
      { weekday: 2, startTime: "16:00", endTime: "20:00" },
    ];
    const bookings = [
      { id: "in", blocks: [block("2027-03-02", "16:00", "17:00")] },
      { id: "gap", blocks: [block("2027-03-02", "13:30", "14:30")] },
    ];
    expect(
      outsideWorkingTime({ ...schedule, workingHours: split }, bookings),
    ).toEqual(["gap"]);
  });
});
