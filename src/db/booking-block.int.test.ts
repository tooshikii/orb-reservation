import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { busyParts, endOf } from "@/domain/availability/busy-parts";
import { newManageCode } from "@/domain/booking/manage-code";
import { wallToUtc } from "@/domain/time";
import { createDb } from "./client";
import * as s from "./schema";
import { seed } from "./seed";

const { db, close } = createDb(
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test",
);
afterAll(close);

const NOW = new Date("2027-03-01T08:00:00Z");
let seeded: Awaited<ReturnType<typeof seed>>;
beforeEach(async () => {
  seeded = await seed(db, { now: NOW });
});

/** Inserts a booking and its blocks in one transaction, as the app will. */
async function book(
  service: typeof s.service.$inferSelect,
  startsAt: Date,
  clientName = "Test",
) {
  const parts = busyParts(startsAt, service);
  return db.transaction(async (tx) => {
    const [c] = await tx
      .insert(s.client)
      .values({ name: clientName, instagramHandle: clientName })
      .returning();
    const [b] = await tx
      .insert(s.booking)
      .values({
        stylistId: seeded.sei.id,
        serviceId: service.id,
        clientId: c.id,
        contact: "instagram",
        serviceName: service.name,
        priceCents: service.priceCents,
        startsAt,
        endsAt: endOf(parts),
        status: "confirmed",
        source: "online",
        manageToken: newManageCode(),
      })
      .returning();
    await tx.insert(s.bookingBlock).values(
      parts.map(({ kind, ...during }) => ({
        bookingId: b.id,
        stylistId: seeded.sei.id,
        during,
        kind,
      })),
    );
    return b;
  });
}

const EXCLUSION_VIOLATION = "23P01";
const causeCode = (e: unknown) =>
  (e as { cause?: { code?: string } }).cause?.code;

describe("booking_block no_hard_overlap", () => {
  const tue = "2027-03-09";

  it("refuses an overlapping booking for the same stylist", async () => {
    await book(seeded.services.cut, wallToUtc(tue, "10:00"));
    const err = await book(seeded.services.cut, wallToUtc(tue, "10:30")).catch(
      (e) => e,
    );
    expect(causeCode(err)).toBe(EXCLUSION_VIOLATION);
  });

  it("allows back-to-back bookings (ranges are half-open)", async () => {
    await book(seeded.services.cut, wallToUtc(tue, "10:00"));
    await expect(
      book(seeded.services.cut, wallToUtc(tue, "11:00")),
    ).resolves.toBeDefined();
  });

  it("allows hard over soft: a cut inside a bleach's open part", async () => {
    await book(seeded.services.bleach, wallToUtc(tue, "10:00")); // hard 10–11, soft 11–13
    await expect(
      book(seeded.services.cut, wallToUtc(tue, "11:30")),
    ).resolves.toBeDefined();
  });

  it("allows two soft blocks to overlap", async () => {
    await book(seeded.services.bleach, wallToUtc(tue, "10:00")); // soft 11–13
    await expect(
      book(seeded.services.bleach, wallToUtc(tue, "11:00")), // hard 11–12 over soft, soft 12–14
    ).resolves.toBeDefined();
  });

  it("refuses hard over hard (the opening is fully blocked)", async () => {
    await book(seeded.services.bleach, wallToUtc(tue, "10:00"));
    const err = await book(seeded.services.cut, wallToUtc(tue, "10:30")).catch(
      (e) => e,
    );
    expect(causeCode(err)).toBe(EXCLUSION_VIOLATION);
  });

  it("lets exactly one of two simultaneous bookings for the same slot win", async () => {
    const results = await Promise.allSettled([
      book(seeded.services.cut, wallToUtc(tue, "14:00"), "a"),
      book(seeded.services.cut, wallToUtc(tue, "14:00"), "b"),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const lost = results.find(
      (r) => r.status === "rejected",
    ) as PromiseRejectedResult;
    expect(causeCode(lost.reason)).toBe(EXCLUSION_VIOLATION);
  });

  it("frees the slot when a booking's blocks are deleted (cancel)", async () => {
    const b = await book(seeded.services.cut, wallToUtc(tue, "15:00"));
    await db.delete(s.bookingBlock).where(eq(s.bookingBlock.bookingId, b.id));
    await expect(
      book(seeded.services.cut, wallToUtc(tue, "15:00")),
    ).resolves.toBeDefined();
  });
});

describe("table checks", () => {
  it("client needs an email or an Instagram handle", async () => {
    const err = await db
      .insert(s.client)
      .values({ name: "Nobody" })
      .catch((e) => e);
    expect(causeCode(err)).toBe("23514");
  });

  it("long service opening must be 15..duration-15; normal services have none", async () => {
    const bad = (v: { longService: boolean; openingMin: number | null }) =>
      db
        .insert(s.service)
        .values({
          stylistId: seeded.sei.id,
          name: "Bad",
          priceCents: 0,
          durationMin: 60,
          ...v,
        })
        .catch((e) => e);
    expect(causeCode(await bad({ longService: true, openingMin: 50 }))).toBe(
      "23514",
    );
    expect(causeCode(await bad({ longService: true, openingMin: null }))).toBe(
      "23514",
    );
    expect(causeCode(await bad({ longService: false, openingMin: 30 }))).toBe(
      "23514",
    );
  });

  it("block kind is hard or soft", async () => {
    const err = await db
      .execute(
        sql`INSERT INTO booking_block (booking_id, stylist_id, during, kind) SELECT id, stylist_id, tstzrange(starts_at, ends_at), 'medium' FROM booking LIMIT 1`,
      )
      .catch((e) => e);
    expect(causeCode(err) ?? (err as { code?: string }).code).toBe("23514");
  });
});
