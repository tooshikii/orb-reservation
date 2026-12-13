import { count } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { afterAll, describe, expect, it } from "vitest";
import { createDb } from "./client";
import * as s from "./schema";
import { seed } from "./seed";

const { db, close } = createDb(
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test",
);
afterAll(async () => {
  await seed(db, { now: NOW }); // leave the demo data for the next file
  await close();
});

const NOW = new Date("2027-03-01T08:00:00Z");

async function rows() {
  const n = async (t: PgTable) =>
    (await db.select({ n: count() }).from(t))[0].n;
  return {
    salon: await n(s.salon),
    user: await n(s.user),
    stylist: await n(s.stylist),
    service: await n(s.service),
    workingHours: await n(s.workingHours),
    timeOff: await n(s.timeOff),
    client: await n(s.client),
    booking: await n(s.booking),
    bookingBlock: await n(s.bookingBlock),
    manageMiss: await n(s.manageMiss),
  };
}

describe("seed modes", () => {
  it("demo (default) seeds sample clients, bookings and a week off", async () => {
    await seed(db, { now: NOW });
    const r = await rows();
    expect(r).toMatchObject({ salon: 1, user: 2, stylist: 1, service: 3 });
    expect(r.workingHours).toBe(5);
    expect(r.timeOff).toBe(1);
    expect(r.client).toBe(2);
    expect(r.booking).toBe(3);
    expect(r.bookingBlock).toBeGreaterThan(0);
  });

  it("staging seeds setup only: no clients, bookings, blocks, time off or misses", async () => {
    await seed(db, { now: NOW }); // dirty first: staging must still wipe it
    await seed(db, { now: NOW, mode: "staging" });
    expect(await rows()).toEqual({
      salon: 1,
      user: 2,
      stylist: 1,
      service: 3,
      workingHours: 5,
      timeOff: 0,
      client: 0,
      booking: 0,
      bookingBlock: 0,
      manageMiss: 0,
    });
  });
});

describe("seed emails", () => {
  it("uses the .test logins by default", async () => {
    await seed(db, { now: NOW });
    const emails = (await db.select({ e: s.user.email }).from(s.user)).map(
      (u) => u.e,
    );
    expect(emails.sort()).toEqual(["admin@orb.test", "sei@orb.test"]);
  });

  it("takes normalised overrides", async () => {
    const r = await seed(db, {
      now: NOW,
      mode: "staging",
      adminEmail: " Owner@Example.com ",
      stylistEmail: "SEI@example.com",
    });
    expect(r.admin.email).toBe("owner@example.com");
    const users = await db.select().from(s.user);
    expect(users.map((u) => [u.role, u.email]).sort()).toEqual([
      ["admin", "owner@example.com"],
      ["stylist", "sei@example.com"],
    ]);
  });

  it("refuses equal emails before touching the database", async () => {
    await seed(db, { now: NOW });
    await expect(
      seed(db, { adminEmail: "x@example.com", stylistEmail: "X@example.com" }),
    ).rejects.toThrow(/must differ/);
    expect((await rows()).booking).toBe(3);
  });
});
