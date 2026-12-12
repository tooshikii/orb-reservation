import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import * as s from "@/db/schema";
import { seed } from "@/db/seed";
import { wallToUtc } from "@/domain/time";
import { flagBounce } from "./bounces";

const { db, close } = createDb(
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test",
);
afterAll(close);

/** Seed: Mia (mia@example.com) has two bookings, Jo (handle only) one. */
const NOW = wallToUtc("2027-03-01", "09:00");
beforeEach(() => seed(db, { now: NOW }));

const bounce = (to: string[]) => ({ type: "bounced" as const, to, at: NOW });
const flagged = async () =>
  (await db.select().from(s.booking)).filter((b) => b.emailBouncedAt);

describe("flagBounce", () => {
  it("flags the client's upcoming bookings, case-insensitive", async () => {
    expect(
      await flagBounce({ db, now: NOW }, bounce(["MIA@example.com"])),
    ).toBe(2);
    expect(
      (await flagged()).every(
        (b) => b.emailBouncedAt?.getTime() === NOW.getTime(),
      ),
    ).toBe(true);
  });

  it("is idempotent and leaves other clients alone", async () => {
    await flagBounce({ db, now: NOW }, bounce(["mia@example.com"]));
    expect(
      await flagBounce({ db, now: NOW }, bounce(["mia@example.com"])),
    ).toBe(0);
    expect(
      await flagBounce({ db, now: NOW }, bounce(["nobody@example.com"])),
    ).toBe(0);
    expect(await flagged()).toHaveLength(2);
  });

  it("skips cancelled and past bookings", async () => {
    // Mia: Cut Wed 3 Mar 11:00–12:00, Trim Thu 4 Mar 11:00. Cancel the trim, then bounce after the cut.
    await db
      .update(s.booking)
      .set({ status: "cancelled", cancelReason: "client" })
      .where(eq(s.booking.serviceName, "Fringe trim"));
    const afterCut = wallToUtc("2027-03-03", "12:30");
    expect(
      await flagBounce({ db, now: afterCut }, bounce(["mia@example.com"])),
    ).toBe(0);
  });
});
