import { describe, expect, it, vi } from "vitest";

const fail = vi.hoisted(() => ({ next: false }));
vi.mock("./test-faults", () => ({
  applyFaults: async () => fail.next,
}));

const warn = vi.hoisted(() => vi.fn());
vi.mock("./log", () => ({ log: { warn } }));

import { runAction, runOptimistic } from "./action";
import { ConflictError } from "./errors";

describe("runAction", () => {
  it("wraps data in an ok result", async () => {
    expect(await runAction("x", async () => 7)).toEqual({ ok: true, data: 7 });
  });

  it("returns expected errors as a failure", async () => {
    const r = await runAction("x", async () => {
      throw new ConflictError();
    });
    expect(r).toEqual({ ok: false, code: "conflict", messageKey: "conflict" });
  });

  it("rethrows unknown errors", async () => {
    await expect(
      runAction("x", async () => {
        throw new Error("bug");
      }),
    ).rejects.toThrow("bug");
  });

  it("fails without running the action when a test fault is set", async () => {
    fail.next = true;
    const fn = vi.fn(async () => 1);
    const r = await runAction("x", fn);
    fail.next = false;
    expect(fn).not.toHaveBeenCalled();
    expect(r).toMatchObject({ ok: false, code: "db_unavailable" });
  });
});

describe("runOptimistic", () => {
  it("logs one optimistic_rollback line per failure, with who", async () => {
    warn.mockClear();
    const r = await runOptimistic("x", { stylistId: "s1" }, async () => {
      throw new ConflictError();
    });
    expect(r.ok).toBe(false);
    expect(warn).toHaveBeenCalledWith("optimistic_rollback", {
      code: "conflict",
      stylistId: "s1",
    });
  });

  it("logs nothing on success", async () => {
    warn.mockClear();
    await runOptimistic("x", { userId: "u1" }, async () => 1);
    expect(warn).not.toHaveBeenCalled();
  });
});
