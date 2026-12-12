import { describe, expect, it } from "vitest";
import { cronAuthorized } from "./cron-auth";

const h = (auth?: string) =>
  new Headers(auth ? { authorization: auth } : undefined);

describe("cronAuthorized", () => {
  it("accepts the bearer secret", () => {
    expect(cronAuthorized(h("Bearer s3cret-value"), "s3cret-value")).toBe(true);
  });
  it("refuses a wrong or missing secret", () => {
    expect(cronAuthorized(h("Bearer nope"), "s3cret-value")).toBe(false);
    expect(cronAuthorized(h(), "s3cret-value")).toBe(false);
  });
  it("refuses everything when no secret is set", () => {
    expect(cronAuthorized(h("Bearer "), "")).toBe(false);
    expect(cronAuthorized(h("Bearer undefined"), undefined)).toBe(false);
  });
});
