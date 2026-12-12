import { describe, expect, it } from "vitest";
import { wallToUtc } from "@/domain/time";
import { timeOffLabel, weekdaySummary } from "./staff-format";

describe("weekdaySummary (S1 hours row)", () => {
  it("joins a run of days", () => {
    expect(weekdaySummary([6, 2, 3, 4, 5])).toBe("Tue to Sat");
  });
  it("lists days with gaps", () => {
    expect(weekdaySummary([2, 4, 6])).toBe("Tue, Thu, Sat");
  });
  it("null with no days", () => {
    expect(weekdaySummary([])).toBeNull();
  });
});

describe("timeOffLabel", () => {
  it("whole days end the day before the end midnight", () => {
    expect(
      timeOffLabel(
        wallToUtc("2026-12-24", "00:00"),
        wallToUtc("2027-01-03", "00:00"),
      ),
    ).toEqual({ from: "Thu 24 Dec", to: "Sat 2 Jan" });
  });
  it("a time range shows times", () => {
    expect(
      timeOffLabel(
        wallToUtc("2027-03-02", "12:00"),
        wallToUtc("2027-03-02", "15:00"),
      ),
    ).toEqual({ from: "Tue 2 Mar, 12:00", to: "15:00" });
  });
});
