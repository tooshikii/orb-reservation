import { describe, expect, it } from "vitest";
import { wallToUtc } from "@/domain/time";
import { nextFree } from "./availability";
import { input, NOW, services } from "./fixtures";

const at = (date: string, time: string) => wallToUtc(date, time);

describe("nextFree: earliest start that passes every rule", () => {
  it("finds the first slot from now, whatever from/to say", () => {
    const hit = nextFree(input({ from: "2027-03-10", to: "2027-03-10" }));
    expect(hit).toEqual({
      date: "2027-03-02",
      start: at("2027-03-02", "10:00"),
      label: "10:00",
      kind: "instant",
    });
  });

  it("prefers a later instant time over an earlier needs_approval one", () => {
    const soft = {
      start: at("2027-03-02", "10:00"),
      end: at("2027-03-02", "19:00"),
      kind: "soft" as const,
    };
    expect(nextFree(input({ bookingBlocks: [soft] }))).toMatchObject({
      date: "2027-03-03",
      label: "10:00",
      kind: "instant",
    });
  });

  it("falls back to the earliest needs_approval time", () => {
    const soft = {
      start: at("2027-03-02", "10:00"),
      end: at("2027-03-02", "19:00"),
      kind: "soft" as const,
    };
    const onlyTuesday = input({
      bookingBlocks: [soft],
      workingHours: [{ weekday: 2, startTime: "10:00", endTime: "19:00" }],
      rules: { HORIZON_WEEKS: 1 },
    });
    expect(nextFree(onlyTuesday)).toMatchObject({
      date: "2027-03-02",
      label: "10:00",
      kind: "needs_approval",
    });
  });

  it("respects the 12 h notice", () => {
    const now = at("2027-03-02", "09:00");
    expect(nextFree(input({ now }))?.start).toEqual(at("2027-03-03", "10:00"));
  });

  it("skips booked and off days", () => {
    const hit = nextFree(
      input({
        service: services.cut,
        bookingBlocks: [
          {
            start: at("2027-03-02", "10:00"),
            end: at("2027-03-02", "19:00"),
            kind: "hard",
          },
        ],
        timeOff: [
          {
            kind: "off",
            start: at("2027-03-03", "00:00"),
            end: at("2027-03-04", "00:00"),
          },
        ],
      }),
    );
    expect(hit?.date).toBe("2027-03-04");
    expect(hit?.label).toBe("10:00");
  });

  it("returns null when nothing is free up to the horizon", () => {
    expect(nextFree(input({ workingHours: [] }))).toBeNull();
  });

  it("finds a slot near the end of the horizon", () => {
    const hit = nextFree(
      input({
        timeOff: [{ kind: "off", start: NOW, end: at("2027-04-24", "00:00") }],
      }),
    );
    expect(hit?.date).toBe("2027-04-24");
  });
});
