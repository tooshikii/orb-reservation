import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runMigrations } from "./migrate";
import { readJournal, readPending } from "./pending";
import { createTempDb } from "./test/temp-db";

let tmp: Awaited<ReturnType<typeof createTempDb>>;
beforeEach(async () => {
  tmp = await createTempDb();
});
afterEach(() => tmp.drop());

describe("readPending", () => {
  it("lists all migrations on an empty database", async () => {
    const all = readJournal("drizzle").entries.map((e) => e.tag);
    expect(await readPending(tmp.url, "drizzle")).toEqual(all);
  });

  it("lists none after migrating", async () => {
    await runMigrations(tmp.url);
    expect(await readPending(tmp.url, "drizzle")).toEqual([]);
  });

  it("fails on a connection error", async () => {
    const bad = new URL(tmp.url);
    bad.port = "1";
    await expect(readPending(bad.toString(), "drizzle")).rejects.toThrow();
  });
});
