import { describe, expect, it } from "vitest";
import { testLoginEnabled } from "./test-login";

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
});
