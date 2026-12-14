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

  it("releases idle connections and fails fast on a full pool", () => {
    const timeouts = {
      idle_timeout: 20,
      connect_timeout: 10,
      max_lifetime: 300,
    };
    expect(clientOptions({ VERCEL: "1" })).toMatchObject(timeouts);
    expect(clientOptions({})).toMatchObject(timeouts);
  });
});
