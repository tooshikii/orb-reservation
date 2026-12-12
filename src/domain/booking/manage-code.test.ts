import { describe, expect, it } from "vitest";
import {
  formatManageCode,
  newManageCode,
  normalizeManageCode,
} from "./manage-code";

describe("newManageCode", () => {
  it("is 10 lowercase Crockford base32 characters", () => {
    for (let i = 0; i < 200; i++)
      expect(newManageCode()).toMatch(/^[0-9a-hjkmnp-tv-z]{10}$/);
  });

  it("does not repeat", () => {
    const codes = new Set(Array.from({ length: 1000 }, newManageCode));
    expect(codes.size).toBe(1000);
  });
});

describe("formatManageCode", () => {
  it("puts a hyphen after 5", () => {
    expect(formatManageCode("k7m2qx9prt")).toBe("k7m2q-x9prt");
  });
});

describe("normalizeManageCode", () => {
  it.each([
    ["k7m2q-x9prt", "k7m2qx9prt"],
    ["k7m2qx9prt", "k7m2qx9prt"],
    ["K7M2Q-X9PRT", "k7m2qx9prt"],
    ["k7m2q-x9prO", "k7m2qx9pr0"],
    ["k7m2q-x9prI", "k7m2qx9pr1"],
    ["k7m2q-x9prl", "k7m2qx9pr1"],
  ])("%s → %s", (input, out) => {
    expect(normalizeManageCode(input)).toBe(out);
  });

  it.each([
    "",
    "k7m2q",
    "k7m2q-x9prtt",
    "k7m2q-x9pru",
    "k7m2q_x9prt",
    "9UwHFQoVzmFKe--rcLyfPg",
  ])("refuses %j", (input) => {
    expect(normalizeManageCode(input)).toBeNull();
  });
});
