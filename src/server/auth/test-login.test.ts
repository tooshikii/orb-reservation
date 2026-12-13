import { afterEach, describe, expect, it, vi } from "vitest";
import { testLoginEnabled } from "./test-login";

afterEach(() => vi.restoreAllMocks());

describe("testLoginEnabled", () => {
  it("is on for tests and E2E_LOGIN=1 only", () => {
    expect(testLoginEnabled({ NODE_ENV: "test" })).toBe(true);
    expect(testLoginEnabled({ NODE_ENV: "production", E2E_LOGIN: "1" })).toBe(
      true,
    );
    expect(testLoginEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(testLoginEnabled({ NODE_ENV: "development", E2E_LOGIN: "0" })).toBe(
      false,
    );
  });

  it("stays on for Vercel previews", () => {
    expect(testLoginEnabled({ VERCEL_ENV: "preview", E2E_LOGIN: "1" })).toBe(
      true,
    );
  });

  it("is off on Vercel production even with E2E_LOGIN=1, and logs an error", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const prod = { VERCEL_ENV: "production", E2E_LOGIN: "1" };
    expect(testLoginEnabled(prod)).toBe(false);
    expect(testLoginEnabled({ ...prod, NODE_ENV: "test" })).toBe(false);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0][0]).toMatch(/E2E_LOGIN/);
  });
});
