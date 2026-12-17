import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import * as s from "@/db/schema";
import { seed } from "@/db/seed";
import { wallToUtc } from "@/domain/time";
import { FakeCalendar } from "@/ports/calendar";
import { RecordingEmail } from "@/ports/email";
import { runExpirePending } from "../jobs/expire-pending";
import type { BookingDeps } from "./bookings";
import { createOnlineBooking } from "./bookings";
import {
  acceptBooking,
  cancelBookingAsStylist,
  createStylistBooking,
  declineBooking,
  getStylistBooking,
  moveBookingAsStylist,
  stylistDaySlots,
} from "./stylist-bookings";

const { db, close } = createDb(
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test",
);
afterAll(close);

/** Monday 2027-03-01 09:00 Berlin. Seed: Wed 3 11:00 cut (Mia), Thu 4 10:00 bleach (Jo; soft 11–13) + 11:00 trim. */
const NOW = wallToUtc("2027-03-01", "09:00");
const calendar = new FakeCalendar();
const deps: BookingDeps = { db, calendar, now: NOW };
const tue = (time: string) => wallToUtc("2027-03-09", time);

let seeded: Awaited<ReturnType<typeof seed>>;
let seiId: string;
beforeEach(async () => {
  calendar.reset();
  seeded = await seed(db, { now: NOW });
  seiId = seeded.sei.id;
});

const dm = (
  over: Partial<Parameters<typeof createStylistBooking>[2]> = {},
) => ({
  name: "Lena",
  instagramHandle: "lena.m",
  email: undefined,
  serviceId: seeded.services.cut.id,
  startsAt: tue("10:00"),
  squeeze: false,
  sendConfirmation: false,
  ...over,
});

async function otherStylist() {
  const [u] = await db
    .insert(s.user)
    .values({ name: "Kai", email: "kai@orb.test" })
    .returning();
  const [kai] = await db
    .insert(s.stylist)
    .values({ userId: u.id, slug: "kai", displayName: "Kai" })
    .returning();
  return kai;
}

const blocksOf = (bookingId: string) =>
  db
    .select()
    .from(s.bookingBlock)
    .where(eq(s.bookingBlock.bookingId, bookingId));

describe("createStylistBooking (S6)", () => {
  it("books a free time, confirmed, source stylist, no client email", async () => {
    const b = await createStylistBooking(deps, seiId, dm());
    expect(b).toMatchObject({
      status: "confirmed",
      source: "stylist",
      contact: "instagram",
      serviceName: "Cut",
    });
    expect(await blocksOf(b.id)).toHaveLength(1);
  });

  it("is confirmed even over soft time (S6 never needs approval)", async () => {
    const b = await createStylistBooking(
      deps,
      seiId,
      dm({ startsAt: wallToUtc("2027-03-04", "11:30") }),
    );
    expect(b).toMatchObject({ status: "confirmed", needsApproval: false });
  });

  it("an email without the tick still gets later booking emails", async () => {
    const b = await createStylistBooking(
      deps,
      seiId,
      dm({ email: "lena@example.com", sendConfirmation: false }),
    );
    expect(b.contact).toBe("email");
  });

  it("an email with the tick is an email contact", async () => {
    const b = await createStylistBooking(
      deps,
      seiId,
      dm({ email: "lena@example.com", sendConfirmation: true }),
    );
    expect(b.contact).toBe("email");
  });

  it("refuses a time that isn't offered, unless squeezed in", async () => {
    // Monday is off; 21:00 is after closing.
    const off = wallToUtc("2027-03-08", "21:00");
    await expect(
      createStylistBooking(deps, seiId, dm({ startsAt: off })),
    ).rejects.toMatchObject({ code: "not_offered" });
    const b = await createStylistBooking(
      deps,
      seiId,
      dm({ startsAt: off, squeeze: true }),
    );
    expect(b.startsAt).toEqual(off);
  });

  it("squeeze-in skips Google busy time and notice, never overlap", async () => {
    calendar.addBusy(seiId, { start: tue("10:00"), end: tue("12:00") });
    const soon = wallToUtc("2027-03-01", "10:00");
    await createStylistBooking(
      deps,
      seiId,
      dm({ startsAt: soon, squeeze: true }),
    );
    await createStylistBooking(deps, seiId, dm({ squeeze: true }));
    await expect(
      createStylistBooking(
        deps,
        seiId,
        dm({ startsAt: wallToUtc("2027-03-03", "11:30"), squeeze: true }),
      ),
    ).rejects.toMatchObject({ code: "slot_taken" });
  });

  it("squeeze-in may use soft time, never the opening", async () => {
    // Bleach Thu 10:00: hard 10–11, soft 11–13; the trim sits 11:00–11:20.
    const b = await createStylistBooking(
      deps,
      seiId,
      dm({ startsAt: wallToUtc("2027-03-04", "11:20"), squeeze: true }),
    );
    expect(b.id).toBeTruthy();
    await expect(
      createStylistBooking(
        deps,
        seiId,
        dm({ startsAt: wallToUtc("2027-03-04", "10:30"), squeeze: true }),
      ),
    ).rejects.toMatchObject({ code: "slot_taken" });
  });

  it("refuses another stylist's service", async () => {
    const kai = await otherStylist();
    await expect(
      createStylistBooking(deps, kai.id, dm()),
    ).rejects.toMatchObject({
      code: "not_found",
    });
  });
});

describe("stylistDaySlots", () => {
  it("lists free starts for a day, its own booking counting as free when moving", async () => {
    const day = await stylistDaySlots(deps, seiId, {
      serviceId: seeded.services.cut.id,
      date: "2027-03-03",
    });
    expect(day?.slots.map((x) => x.label)).not.toContain("11:00");
    const [cut] = await db
      .select()
      .from(s.booking)
      .where(eq(s.booking.serviceId, seeded.services.cut.id));
    const moving = await stylistDaySlots(deps, seiId, {
      serviceId: seeded.services.cut.id,
      date: "2027-03-03",
      excludeBookingId: cut.id,
    });
    expect(moving?.slots.map((x) => x.label)).toContain("11:00");
  });

  it("null for another stylist's service", async () => {
    const kai = await otherStylist();
    expect(
      await stylistDaySlots(deps, kai.id, {
        serviceId: seeded.services.cut.id,
        date: "2027-03-03",
      }),
    ).toBeNull();
  });
});

describe("move and cancel as stylist (S-08)", () => {
  const cutBooking = async () =>
    (
      await db
        .select()
        .from(s.booking)
        .where(eq(s.booking.serviceId, seeded.services.cut.id))
    )[0];

  it("finds only the stylist's own booking by code", async () => {
    const b = await cutBooking();
    expect(
      (await getStylistBooking(deps, seiId, b.manageToken))?.booking.id,
    ).toBe(b.id);
    const kai = await otherStylist();
    expect(await getStylistBooking(deps, kai.id, b.manageToken)).toBeNull();
  });

  it("moves inside the 24 h cut-off", async () => {
    const b = await cutBooking();
    const late = { ...deps, now: wallToUtc("2027-03-03", "08:00") };
    const moved = await moveBookingAsStylist(late, seiId, {
      bookingId: b.id,
      startsAt: wallToUtc("2027-03-03", "13:00"),
      squeeze: true,
    });
    expect(moved.startsAt).toEqual(wallToUtc("2027-03-03", "13:00"));
    expect(moved.previousStartsAt).toEqual(b.startsAt);
    expect((await blocksOf(b.id))[0].during.start).toEqual(moved.startsAt);
  });

  it("move without squeeze must be an offered time", async () => {
    const b = await cutBooking();
    await expect(
      moveBookingAsStylist(deps, seiId, {
        bookingId: b.id,
        startsAt: wallToUtc("2027-03-03", "10:15"),
        squeeze: false,
      }),
    ).rejects.toMatchObject({ code: "not_offered" });
  });

  it("cancels with reason stylist and frees the blocks", async () => {
    const b = await cutBooking();
    const c = await cancelBookingAsStylist(deps, seiId, b.id);
    expect(c).toMatchObject({ status: "cancelled", cancelReason: "stylist" });
    expect(await blocksOf(b.id)).toEqual([]);
    await expect(
      cancelBookingAsStylist(deps, seiId, b.id),
    ).rejects.toMatchObject({
      code: "already_cancelled",
    });
  });

  it("refuses another stylist's booking", async () => {
    const b = await cutBooking();
    const kai = await otherStylist();
    await expect(
      cancelBookingAsStylist(deps, kai.id, b.id),
    ).rejects.toMatchObject({
      code: "not_found",
    });
  });
});

describe("pending bookings: accept, decline, expire, stylist move", () => {
  /** A cut requested inside Thu's bleach soft time (pending). */
  const request = () =>
    createOnlineBooking(deps, {
      slug: "sei",
      serviceId: seeded.services.cut.id,
      startsAt: wallToUtc("2027-03-04", "12:00"),
      details: { contact: "email", name: "Lena", email: "lena@example.com" },
    });

  it("accept confirms it and keeps the time", async () => {
    const b = await request();
    expect(b.status).toBe("pending");
    const a = await acceptBooking(deps, seiId, b.id);
    expect(a).toMatchObject({ status: "confirmed", pendingExpiresAt: null });
    expect(await blocksOf(b.id)).toHaveLength(1);
    await expect(acceptBooking(deps, seiId, b.id)).rejects.toMatchObject({
      code: "not_pending",
    });
  });

  it("decline cancels it (declined) and frees the time", async () => {
    const b = await request();
    const d = await declineBooking(deps, seiId, b.id);
    expect(d).toMatchObject({ status: "cancelled", cancelReason: "declined" });
    expect(await blocksOf(b.id)).toEqual([]);
  });

  it("another stylist can't answer it", async () => {
    const b = await request();
    const kai = await otherStylist();
    await expect(acceptBooking(deps, kai.id, b.id)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("a stylist move keeps it pending, with no approval check", async () => {
    const b = await request();
    const moved = await moveBookingAsStylist(deps, seiId, {
      bookingId: b.id,
      startsAt: wallToUtc("2027-03-04", "15:00"),
      squeeze: false,
    });
    expect(moved.status).toBe("pending");
  });

  it("expire-pending ends it after pending_expires_at, once", async () => {
    const b = await request();
    const job = { db, calendar, email: new RecordingEmail(), now: NOW };
    expect(await runExpirePending(job)).toEqual({ expired: 0 });
    const later = { ...job, now: b.pendingExpiresAt ?? NOW };
    expect(await runExpirePending(later)).toEqual({ expired: 1 });
    const [row] = await db
      .select()
      .from(s.booking)
      .where(eq(s.booking.id, b.id));
    expect(row).toMatchObject({ status: "cancelled", cancelReason: "expired" });
    expect(await blocksOf(b.id)).toEqual([]);
    expect(job.email.sent.map((m) => m.idempotencyKey)).toEqual([
      `${b.id}:expired:1`,
    ]);
    expect(await runExpirePending(later)).toEqual({ expired: 0 });
  });
});
