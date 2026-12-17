import { describe, expect, it } from "vitest";
import { wallToUtc } from "@/domain/time";
import { canSqueezeIn, isStartOffered, offeredKind } from "./availability";
import { input, services } from "./fixtures";

const tue = (time: string) => wallToUtc("2027-03-02", time);

describe("isStartOffered: server re-check of a chosen time", () => {
  it("accepts an offered start", () => {
    expect(isStartOffered(input(), tue("10:30"))).toBe(true);
  });

  it("refuses a start off the grid", () => {
    expect(isStartOffered(input(), tue("10:15"))).toBe(false);
  });

  it("refuses a start taken since the page loaded", () => {
    const taken = input({
      bookingBlocks: [{ start: tue("10:00"), end: tue("11:00"), kind: "hard" }],
    });
    expect(isStartOffered(taken, tue("10:30"))).toBe(false);
  });

  it("tells instant from needs_approval", () => {
    const soft = input({
      bookingBlocks: [{ start: tue("11:00"), end: tue("13:00"), kind: "soft" }],
    });
    expect(offeredKind(soft, tue("11:30"))).toBe("needs_approval");
    expect(offeredKind(soft, tue("13:00"))).toBe("instant");
    expect(offeredKind(soft, tue("10:15"))).toBeNull();
  });

  it("checks the start's own day, whatever from/to say", () => {
    expect(
      isStartOffered(
        input({ from: "2027-03-05", to: "2027-03-05" }),
        tue("10:30"),
      ),
    ).toBe(true);
  });
});

describe("canSqueezeIn: stylist books any time except over another booking", () => {
  // Bleach at 10:00: hard 10–11, soft 11–13.
  const blocks = [
    { start: tue("10:00"), end: tue("11:00"), kind: "hard" as const },
    { start: tue("11:00"), end: tue("13:00"), kind: "soft" as const },
  ];

  it("ignores hours, notice, grid and Google busy time", () => {
    expect(
      canSqueezeIn({
        start: wallToUtc("2027-03-01", "21:10"),
        service: services.cut,
        bookingBlocks: [],
      }),
    ).toBe(true);
  });

  it("refuses an overlap with a booking block", () => {
    expect(
      canSqueezeIn({
        start: tue("10:30"),
        service: services.cut,
        bookingBlocks: blocks,
      }),
    ).toBe(false);
  });

  it("allows a booking over soft time (stylist bookings never need approval)", () => {
    expect(
      canSqueezeIn({
        start: tue("11:05"),
        service: services.cut,
        bookingBlocks: blocks,
      }),
    ).toBe(true);
  });
});
