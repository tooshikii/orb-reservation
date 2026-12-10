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
          { start: at("2027-03-02", "10:00"), end: at("2027-03-02", "19:00") },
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
