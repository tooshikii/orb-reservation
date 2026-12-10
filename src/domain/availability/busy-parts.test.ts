import { describe, expect, it } from "vitest";
import { busyParts } from "./busy-parts";

const t = new Date("2027-03-02T09:00:00Z");
const at = (min: number) => new Date(t.getTime() + min * 60_000);

describe("busyParts", () => {
  it("no gap: one part for the whole service", () => {
    expect(busyParts(t, { durationMin: 60 })).toEqual([
      { start: t, end: at(60) },
    ]);
  });

  it("with gap: two parts around the gap", () => {
    const bleach = { durationMin: 150, gapStartMin: 60, gapLengthMin: 45 };
    expect(busyParts(t, bleach)).toEqual([
      { start: t, end: at(60) },
      { start: at(105), end: at(150) },
    ]);
  });

  it("null gap fields count as no gap", () => {
    expect(
      busyParts(t, { durationMin: 20, gapStartMin: null, gapLengthMin: null }),
    ).toHaveLength(1);
  });
});
