import { describe, expect, it } from "vitest";
import { clientOptions } from "./client";

describe("clientOptions", () => {
  it("never prepares statements (Supavisor transaction mode)", () => {
    expect(clientOptions({}).prepare).toBe(false);
    expect(clientOptions({ VERCEL: "1" }).prepare).toBe(false);
  });

  it("uses one connection on Vercel, five elsewhere", () => {
    expect(clientOptions({ VERCEL: "1" }).max).toBe(1);
    expect(clientOptions({}).max).toBe(5);
  });
});

describe("clientOptions: connection release (Supavisor pool)", () => {
  for (const env of [{}, { VERCEL: "1" }]) {
    const label = "VERCEL" in env ? "on Vercel" : "elsewhere";

    it(`closes idle connections after 20 s ${label}`, () => {
      expect(clientOptions(env).idle_timeout).toBe(20);
    });

    it(`gives up connecting after 10 s ${label}`, () => {
      expect(clientOptions(env).connect_timeout).toBe(10);
    });

    it(`recycles connections after 5 min ${label}`, () => {
      expect(clientOptions(env).max_lifetime).toBe(300);
    });
  }
});
