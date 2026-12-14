import { describe, expect, it } from "vitest";
import { createWriteQueue } from "./write-queue";

const later = <T>(ms: number, v: T, log: string[], tag: string) =>
  new Promise<T>((r) =>
    setTimeout(() => {
      log.push(tag);
      r(v);
    }, ms),
  );

describe("write queue", () => {
  it("runs writes to one item in order, so the last value lands last", async () => {
    const q = createWriteQueue();
    const log: string[] = [];
    const a = q.enqueue("cut", () => later(30, 1, log, "a"));
    const b = q.enqueue("cut", () => later(1, 2, log, "b"));
    expect(await Promise.all([a, b])).toEqual([1, 2]);
    expect(log).toEqual(["a", "b"]);
  });

  it("runs different items in parallel", async () => {
    const q = createWriteQueue();
    const log: string[] = [];
    await Promise.all([
      q.enqueue("cut", () => later(30, 1, log, "cut")),
      q.enqueue("fringe", () => later(1, 2, log, "fringe")),
    ]);
    expect(log).toEqual(["fringe", "cut"]);
  });

  it("a failed write does not block the next one", async () => {
    const q = createWriteQueue();
    const a = q.enqueue("cut", () => Promise.reject(new Error("x")));
    const b = q.enqueue("cut", async () => "ok");
    await expect(a).rejects.toThrow("x");
    expect(await b).toBe("ok");
  });

  it("counts items in flight", async () => {
    const q = createWriteQueue();
    const a = q.enqueue("cut", () => later(5, 1, [], ""));
    expect(q.busy()).toBe(true);
    await a;
    await Promise.resolve();
    expect(q.busy()).toBe(false);
  });
});
