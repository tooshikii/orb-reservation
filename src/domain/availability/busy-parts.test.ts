import { describe, expect, it } from "vitest";
import { busyParts, splitEvent } from "./busy-parts";

const t = new Date("2027-03-02T09:00:00Z");
const at = (min: number) => new Date(t.getTime() + min * 60_000);

describe("busyParts", () => {
  it("normal service: one hard block for the whole service", () => {
    expect(busyParts(t, { durationMin: 60 })).toEqual([
      { start: t, end: at(60), kind: "hard" },
    ]);
  });

  it("long service: hard opening, soft rest", () => {
    const bleach = { durationMin: 180, longService: true, openingMin: 60 };
    expect(busyParts(t, bleach)).toEqual([
      { start: t, end: at(60), kind: "hard" },
      { start: at(60), end: at(180), kind: "soft" },
    ]);
  });

  it("ignores opening_min when the service is not long", () => {
    expect(
      busyParts(t, { durationMin: 60, longService: false, openingMin: 30 }),
    ).toHaveLength(1);
  });
});

describe("splitEvent (Google times of an app event)", () => {
  const bleach = { longService: true, openingMin: 60 };

  it("splits a stretched event from its Google start", () => {
    expect(splitEvent(t, at(210), bleach)).toEqual([
      { start: t, end: at(60), kind: "hard" },
      { start: at(60), end: at(210), kind: "soft" },
    ]);
  });

  it("is all hard when shortened to the opening or less", () => {
    expect(splitEvent(t, at(45), bleach)).toEqual([
      { start: t, end: at(45), kind: "hard" },
    ]);
  });
});
