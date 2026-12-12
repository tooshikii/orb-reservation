import { describe, expect, it } from "vitest";
import { aboutTime, dayTime, price } from "./format";

describe("format", () => {
  it("prices", () => {
    expect(price(6000)).toBe("€60");
    expect(price(18000, true)).toBe("from €180");
    expect(price(1550)).toBe("€15.50");
  });

  it("about-times", () => {
    expect(aboutTime(60)).toBe("About 1 h");
    expect(aboutTime(150)).toBe("About 2 h 30 min");
    expect(aboutTime(20)).toBe("About 20 min");
  });

  it("shows Berlin time", () => {
    expect(dayTime(new Date("2027-12-14T15:00:00Z"))).toBe("Tue 14 Dec, 16:00");
  });
});
