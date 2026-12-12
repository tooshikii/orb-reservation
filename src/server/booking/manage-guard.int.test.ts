import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import * as s from "@/db/schema";
import { seed } from "@/db/seed";
import { formatManageCode } from "@/domain/booking/manage-code";
import {
  checkManageCode,
  MISS_LIMIT,
  manageCodeExists,
  recordMiss,
  tooManyMisses,
} from "./manage-guard";

const { db, close } = createDb(
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test",
);
afterAll(close);
beforeEach(async () => {
  await db.delete(s.manageMiss);
});

const NOW = new Date("2027-03-01T08:00:00Z");
const minutes = (m: number) => new Date(NOW.getTime() + m * 60_000);

describe("manage code guess limit", () => {
  it(`blocks an IP after ${MISS_LIMIT} misses in an hour`, async () => {
    for (let i = 0; i < MISS_LIMIT - 1; i++)
      await recordMiss(db, "1.2.3.4", NOW);
    expect(await tooManyMisses(db, "1.2.3.4", NOW)).toBe(false);
    await recordMiss(db, "1.2.3.4", NOW);
    expect(await tooManyMisses(db, "1.2.3.4", NOW)).toBe(true);
    expect(await tooManyMisses(db, "5.6.7.8", NOW)).toBe(false);
  });

  it("forgets misses older than an hour", async () => {
    for (let i = 0; i < MISS_LIMIT; i++) await recordMiss(db, "1.2.3.4", NOW);
    expect(await tooManyMisses(db, "1.2.3.4", minutes(61))).toBe(false);
  });

  it("does not store the raw IP", async () => {
    await recordMiss(db, "1.2.3.4", NOW);
    const [row] = await db.select().from(s.manageMiss);
    expect(row.ipKey).not.toContain("1.2.3.4");
  });
});

describe("manageCodeExists", () => {
  it("knows a booking's code, typed loosely", async () => {
    await seed(db, { now: NOW });
    const [b] = await db.select().from(s.booking).limit(1);
    expect(
      await manageCodeExists(db, formatManageCode(b.manageToken).toUpperCase()),
    ).toBe(true);
    expect(await manageCodeExists(db, "zzzzz-zzzzz")).toBe(false);
    expect(await manageCodeExists(db, "link-not-found")).toBe(false);
  });
});

describe("checkManageCode: one gate for pages and actions", () => {
  it("passes a real code and counts a wrong one", async () => {
    await seed(db, { now: NOW });
    const [b] = await db.select().from(s.booking).limit(1);
    expect(await checkManageCode(db, b.manageToken, "1.2.3.4", NOW)).toBe("ok");
    expect(await checkManageCode(db, "zzzzz-zzzzz", "1.2.3.4", NOW)).toBe(
      "miss",
    );
    expect(await db.select().from(s.manageMiss)).toHaveLength(1);
  });

  it("blocks even a real code once the IP hit the limit", async () => {
    await seed(db, { now: NOW });
    const [b] = await db.select().from(s.booking).limit(1);
    for (let i = 0; i < MISS_LIMIT; i++)
      await checkManageCode(db, `zzzzz-zzzz${i % 10}`, "1.2.3.4", NOW);
    expect(await checkManageCode(db, b.manageToken, "1.2.3.4", NOW)).toBe(
      "blocked",
    );
  });
});
