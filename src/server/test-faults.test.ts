import { describe, expect, it } from "vitest";
import { readFaults } from "./test-faults";

const on = { E2E_LOGIN: "1", NODE_ENV: "production" };
const off = { NODE_ENV: "production" };

describe("readFaults", () => {
  it("reads delay and the action to fail", () => {
    const get = (k: string) =>
      ({ "e2e-delay": "800", "e2e-fail": "setServiceHidden" })[k];
    expect(readFaults(get, on, "setServiceHidden")).toEqual({
      delayMs: 800,
      fail: true,
    });
    expect(readFaults(get, on, "saveHours")).toEqual({
      delayMs: 800,
      fail: false,
    });
  });

  it("is off without the E2E guard", () => {
    const get = () => "800";
    expect(readFaults(get, off, "x")).toEqual({ delayMs: 0, fail: false });
  });

  it("ignores bad or huge delays", () => {
    expect(readFaults(() => "abc", on, "x").delayMs).toBe(0);
    expect(readFaults(() => "999999", on, "x").delayMs).toBe(20_000);
  });
});
