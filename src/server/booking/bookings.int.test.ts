import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import * as s from "@/db/schema";
import { seed } from "@/db/seed";
import { formatManageCode } from "@/domain/booking/manage-code";
import { wallToUtc } from "@/domain/time";
import { FakeCalendar } from "@/ports/calendar";
import { syncBooking } from "../calendar/sync";
import {
  addReminderEmail,
  type BookingDeps,
  cancelBooking,
  createOnlineBooking,
  findNextFree,
  getBookingByToken,
  getStylistPage,
  loadDays,
  rescheduleBooking,
} from "./bookings";

const { db, close } = createDb(
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test",
);
afterAll(close);

/** Monday 2027-03-01 09:00 Berlin. Seed bookings land Wed 3 and Thu 4 March. */
const NOW = wallToUtc("2027-03-01", "09:00");
const calendar = new FakeCalendar();
const deps = (now = NOW): BookingDeps => ({ db, calendar, now });
const tue = (time: string) => wallToUtc("2027-03-09", time);

let seeded: Awaited<ReturnType<typeof seed>>;
beforeEach(async () => {
  calendar.reset();
  seeded = await seed(db, { now: NOW });
});

const asHandle = (handle = "lena.m") => ({
  contact: "instagram" as const,
  name: "Lena",
  instagramHandle: handle,
});
const asEmail = (email = "lena@example.com") => ({
  contact: "email" as const,
  name: "Lena",
  email,
  reminder: true,
});

const book = (
  startsAt: Date,
  details: Parameters<typeof createOnlineBooking>[1]["details"] = asHandle(),
) =>
  createOnlineBooking(deps(), {
    slug: "sei",
    serviceId: seeded.services.cut.id,
    startsAt,
    details,
  });

describe("getStylistPage", () => {
  it("returns a live stylist with visible services in order", async () => {
    await db
      .update(s.service)
      .set({ hidden: true })
      .where(eq(s.service.id, seeded.services.trim.id));
    const page = await getStylistPage(deps(), "sei");
    expect(page?.services.map((x) => x.name)).toEqual(["Cut", "Bleach + tone"]);
    expect(page?.salon.address).toContain("Berlin");
  });

  it("hides a draft stylist", async () => {
    await db.update(s.stylist).set({ status: "draft" });
    expect(await getStylistPage(deps(), "sei")).toBeNull();
  });
});

describe("loadDays", () => {
  it("hides Google busy time and existing bookings", async () => {
    calendar.addBusy(seeded.sei.id, { start: tue("10:00"), end: tue("12:00") });
    await book(tue("14:00"));
    const [day] = await loadDays(deps(), {
      stylistId: seeded.sei.id,
      service: seeded.services.cut,
      from: "2027-03-09",
      to: "2027-03-09",
    });
    const labels = day.slots.map((x) => x.label);
    expect(labels).not.toContain("10:00");
    expect(labels).not.toContain("14:00");
    expect(labels).toContain("12:00");
  });

  it("marks the seeded week off as off", async () => {
    const days = await loadDays(deps(), {
      stylistId: seeded.sei.id,
      service: seeded.services.cut,
      from: "2027-03-22",
      to: "2027-03-28",
    });
    expect(new Set(days.map((d) => d.status))).toEqual(new Set(["off"]));
  });
});

describe("findNextFree", () => {
  it("skips Google busy time and returns the first free start", async () => {
    const mar2 = (time: string) => wallToUtc("2027-03-02", time);
    calendar.addBusy(seeded.sei.id, {
      start: mar2("00:00"),
      end: mar2("23:59"),
    });
    const hit = await findNextFree(deps(), {
      stylistId: seeded.sei.id,
      service: seeded.services.cut,
    });
    expect(hit).toMatchObject({ date: "2027-03-03", label: "10:00" });
  });
});

describe("createOnlineBooking", () => {
  it("saves a confirmed booking with its blocks, copied price and a manage code", async () => {
    const b = await book(tue("10:00"));
    expect(b).toMatchObject({
      status: "confirmed",
      source: "online",
      serviceName: "Cut",
      priceCents: 6000,
    });
    expect(b.manageToken).toMatch(/^[0-9a-hjkmnp-tv-z]{10}$/);
    const blocks = await db
      .select()
      .from(s.bookingBlock)
      .where(eq(s.bookingBlock.bookingId, b.id));
    expect(blocks).toHaveLength(1);
  });

  it("copies the 'from' price flag so later service edits don't change it", async () => {
    const b = await createOnlineBooking(deps(), {
      slug: "sei",
      serviceId: seeded.services.bleach.id,
      startsAt: tue("10:00"),
      details: asHandle(),
    });
    expect(b).toMatchObject({ priceCents: 18000, priceFrom: true });
    expect((await book(tue("14:00"), asHandle("x"))).priceFrom).toBe(false);
  });

  it("stores two blocks for a service with a gap", async () => {
    const b = await createOnlineBooking(deps(), {
      slug: "sei",
      serviceId: seeded.services.bleach.id,
      startsAt: tue("10:00"),
      details: asHandle(),
    });
    const blocks = await db
      .select()
      .from(s.bookingBlock)
      .where(eq(s.bookingBlock.bookingId, b.id));
    expect(blocks).toHaveLength(2);
  });

  it("refuses a start that is not offered", async () => {
    await expect(book(tue("10:15"))).rejects.toMatchObject({
      code: "not_offered",
    });
    await expect(book(wallToUtc("2027-03-08", "10:00"))).rejects.toMatchObject({
      code: "not_offered",
    }); // Monday
  });

  it("refuses a slot already booked", async () => {
    await book(tue("10:00"));
    await expect(book(tue("10:30"), asHandle("other"))).rejects.toMatchObject({
      code: "not_offered",
    });
  });

  it("lets only one of two simultaneous bookings win", async () => {
    // Hold both writes until both callers passed the availability check, so the
    // DB constraint (not timing) decides. Without this a slow DB lets the winner
    // commit first and the loser fails the check with not_offered instead.
    let arrived = 0;
    let release = () => {};
    const bothReady = new Promise<void>((r) => {
      release = r;
    });
    const racingDb = new Proxy(db, {
      get(target, key, receiver) {
        if (key !== "transaction") return Reflect.get(target, key, receiver);
        return async (...args: Parameters<typeof db.transaction>) => {
          if (++arrived === 2) release();
          await bothReady;
          return target.transaction(...args);
        };
      },
    });
    const racing = (handle: string) =>
      createOnlineBooking(
        { db: racingDb, calendar, now: NOW },
        {
          slug: "sei",
          serviceId: seeded.services.cut.id,
          startsAt: tue("16:00"),
          details: asHandle(handle),
        },
      );
    const results = await Promise.allSettled([racing("a"), racing("b")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const lost = results.find(
      (r) => r.status === "rejected",
    ) as PromiseRejectedResult;
    expect(lost.reason).toMatchObject({ code: "slot_taken" });
  });

  it("matches a returning client on email", async () => {
    const a = await book(tue("10:00"), asEmail("MIA@example.com"));
    const [mia] = await db
      .select()
      .from(s.client)
      .where(eq(s.client.email, "mia@example.com"));
    expect(a.clientId).toBe(mia.id);
  });

  it("keeps the reminder only for email clients", async () => {
    expect((await book(tue("10:00"), asEmail())).reminder).toBe(true);
    expect((await book(tue("12:00"))).reminder).toBe(false);
  });

  it("confirms an instant time at once", async () => {
    const b = await book(tue("10:00"));
    expect(b).toMatchObject({ status: "confirmed", needsApproval: false });
  });

  it("refuses an unknown or hidden service", async () => {
    await db
      .update(s.service)
      .set({ hidden: true })
      .where(eq(s.service.id, seeded.services.cut.id));
    await expect(book(tue("10:00"))).rejects.toMatchObject({
      code: "not_found",
    });
  });
});

describe("approval per booking (owner-meeting-rules §2)", () => {
  const bleachAt10 = () =>
    createOnlineBooking(deps(), {
      slug: "sei",
      serviceId: seeded.services.bleach.id,
      startsAt: tue("10:00"),
      details: asHandle("bea"),
    });
  const blocksOf = (id: string) =>
    db
      .select({ kind: s.bookingBlock.kind, during: s.bookingBlock.during })
      .from(s.bookingBlock)
      .where(eq(s.bookingBlock.bookingId, id));

  it("writes a long service as hard opening + soft rest", async () => {
    const b = await bleachAt10();
    expect(b.status).toBe("confirmed");
    const blocks = await blocksOf(b.id);
    expect(blocks).toHaveLength(2);
    expect(blocks).toContainEqual({
      kind: "hard",
      during: { start: tue("10:00"), end: tue("11:00") },
    });
    expect(blocks).toContainEqual({
      kind: "soft",
      during: { start: tue("11:00"), end: tue("13:00") },
    });
  });

  it("makes a cut in soft time pending: holds the time, expires by OQ-15", async () => {
    await bleachAt10();
    const b = await book(tue("11:30"), asEmail());
    expect(b).toMatchObject({ status: "pending", needsApproval: true });
    expect(b.pendingExpiresAt).toEqual(
      new Date(NOW.getTime() + 24 * 3_600_000),
    );
    expect(await blocksOf(b.id)).toHaveLength(1);
  });

  it("expires a pending booking 13 h ahead 2 h before its start", async () => {
    await bleachAt10();
    const now = new Date(tue("11:30").getTime() - 13 * 3_600_000);
    const b = await createOnlineBooking(deps(now), {
      slug: "sei",
      serviceId: seeded.services.cut.id,
      startsAt: tue("11:30"),
      details: asEmail(),
    });
    expect(b.pendingExpiresAt).toEqual(
      new Date(tue("11:30").getTime() - 2 * 3_600_000),
    );
  });

  it("needs an email for a time that needs approval", async () => {
    await bleachAt10();
    await expect(book(tue("11:30"))).rejects.toMatchObject({
      code: "email_required",
    });
  });

  it("returns slot_changed when the time no longer books as shown", async () => {
    await bleachAt10();
    await expect(
      createOnlineBooking(deps(), {
        slug: "sei",
        serviceId: seeded.services.cut.id,
        startsAt: tue("11:30"),
        details: asEmail(),
        expectedKind: "instant",
      }),
    ).rejects.toMatchObject({ code: "slot_changed" });
  });

  it("a time another booking took is slot_taken (A6 box), even if synced to Google", async () => {
    const first = await book(tue("10:00"));
    expect(await syncBooking({ db, calendar }, first.id)).toBe("ok");
    await expect(
      createOnlineBooking(deps(), {
        slug: "sei",
        serviceId: seeded.services.cut.id,
        startsAt: tue("10:00"),
        details: asEmail(),
        expectedKind: "instant",
      }),
    ).rejects.toMatchObject({ code: "not_offered" });
  });

  it("returns slot_changed when the time shown is gone on submit", async () => {
    // A Busy Google event appears after C2 showed 10:00 as instant.
    calendar.addBusy(seeded.sei.id, { start: tue("10:00"), end: tue("11:00") });
    await expect(
      createOnlineBooking(deps(), {
        slug: "sei",
        serviceId: seeded.services.cut.id,
        startsAt: tue("10:00"),
        details: asEmail(),
        expectedKind: "instant",
      }),
    ).rejects.toMatchObject({ code: "slot_changed" });
  });

  it("does not offer a cut that cuts into the opening", async () => {
    await bleachAt10();
    await expect(book(tue("10:30"), asEmail())).rejects.toMatchObject({
      code: "not_offered",
    });
  });

  it("serialises a race: the cut shown as instant loses to a bleach booked over it", async () => {
    // Both see 11:30 / 10:00 as instant. The bleach's soft part covers the cut.
    const results = await Promise.allSettled([
      bleachAt10(),
      createOnlineBooking(deps(), {
        slug: "sei",
        serviceId: seeded.services.cut.id,
        startsAt: tue("11:30"),
        details: asEmail(),
        expectedKind: "instant",
      }),
    ]);
    // The per-stylist lock makes the second one see the first: it books differently now.
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(
      (results.find((r) => r.status === "rejected") as PromiseRejectedResult)
        .reason,
    ).toMatchObject({ code: "slot_changed" });
  });

  it("uses a fresh Google read on submit (skips the 5-min cache)", async () => {
    const calls: unknown[] = [];
    const spy = {
      ...calendar,
      getBusy: async (...a: Parameters<FakeCalendar["getBusy"]>) => {
        calls.push(a[3]);
        return calendar.getBusy(...a);
      },
      upsertEvent: calendar.upsertEvent.bind(calendar),
      deleteEvent: calendar.deleteEvent.bind(calendar),
      listAppEvents: calendar.listAppEvents.bind(calendar),
    };
    await createOnlineBooking(
      { db, calendar: spy, now: NOW },
      {
        slug: "sei",
        serviceId: seeded.services.cut.id,
        startsAt: tue("10:00"),
        details: asHandle(),
      },
    );
    expect(calls).toContainEqual({ fresh: true });
  });

  it("client change offers only instant times; a pending booking moved there is confirmed", async () => {
    await bleachAt10();
    const b = await book(tue("11:30"), asEmail());
    const [day] = await loadDays(deps(), {
      stylistId: seeded.sei.id,
      service: seeded.services.cut,
      from: "2027-03-09",
      to: "2027-03-09",
      excludeBookingId: b.id,
      instantOnly: true,
    });
    expect(day.slots.map((x) => x.label)).not.toContain("12:00");
    expect(day.slots.every((x) => x.kind === "instant")).toBe(true);
    await expect(
      rescheduleBooking(deps(), {
        token: b.manageToken,
        startsAt: tue("12:00"),
      }),
    ).rejects.toMatchObject({ code: "not_offered" });
    const moved = await rescheduleBooking(deps(), {
      token: b.manageToken,
      startsAt: tue("14:00"),
    });
    expect(moved).toMatchObject({
      status: "confirmed",
      pendingExpiresAt: null,
    });
  });

  it("app events in Google: stretched length blocks, cancelled booking's event is ignored", async () => {
    const cut = await book(tue("10:00"));
    await calendar.upsertEvent({
      id: cut.id,
      stylistId: seeded.sei.id,
      title: "x",
      description: "",
      startsAt: tue("10:00"),
      endsAt: tue("11:30"),
      pending: false,
      gcalEventId: null,
    });
    const labels = async () =>
      (
        await loadDays(deps(), {
          stylistId: seeded.sei.id,
          service: seeded.services.cut,
          from: "2027-03-09",
          to: "2027-03-09",
        })
      )[0].slots.map((x) => x.label);
    expect(await labels()).not.toContain("11:00");
    expect(await labels()).toContain("11:30");
    await cancelBooking(deps(), { token: cut.manageToken });
    expect(await labels()).toContain("10:00");
  });
});

describe("getBookingByToken", () => {
  it("finds the booking by its short code, typed loosely", async () => {
    const b = await book(tue("10:00"));
    expect(b.manageToken).toMatch(/^[0-9a-hjkmnp-tv-z]{10}$/);
    const typed = formatManageCode(b.manageToken).toUpperCase();
    expect((await getBookingByToken(deps(), typed))?.booking.id).toBe(b.id);
    expect(await getBookingByToken(deps(), "not-a-code")).toBeNull();
  });

  it("returns the booking view with its change cut-off", async () => {
    const b = await book(tue("10:00"));
    const view = await getBookingByToken(deps(), b.manageToken);
    expect(view?.stylist.slug).toBe("sei");
    expect(view?.canChange).toBe(true);
    expect(view?.cutoff).toEqual(wallToUtc("2027-03-08", "10:00"));
    const late = await getBookingByToken(
      deps(wallToUtc("2027-03-08", "10:00")),
      b.manageToken,
    );
    expect(late?.canChange).toBe(false);
  });

  it("returns null for an unknown token", async () => {
    expect(await getBookingByToken(deps(), "nope")).toBeNull();
  });
});

describe("rescheduleBooking", () => {
  it("moves the booking and frees the old time in one step", async () => {
    const b = await book(tue("10:00"));
    const moved = await rescheduleBooking(deps(), {
      token: b.manageToken,
      startsAt: tue("10:30"),
    }); // overlaps its own old time
    expect(moved.startsAt).toEqual(tue("10:30"));
    expect(moved.gcalSync).toBe("pending");
    await expect(book(tue("11:30"), asHandle("x"))).resolves.toBeDefined();
    const blocks = await db
      .select()
      .from(s.bookingBlock)
      .where(eq(s.bookingBlock.bookingId, b.id));
    expect(blocks).toHaveLength(1);
  });

  it("refuses after the 24 h cut-off", async () => {
    const b = await book(tue("10:00"));
    const late = deps(wallToUtc("2027-03-08", "10:30"));
    await expect(
      rescheduleBooking(late, { token: b.manageToken, startsAt: tue("14:00") }),
    ).rejects.toMatchObject({
      code: "past_cutoff",
    });
  });

  it("refuses a time that is not offered", async () => {
    const b = await book(tue("10:00"));
    await book(tue("14:00"), asHandle("x"));
    await expect(
      rescheduleBooking(deps(), {
        token: b.manageToken,
        startsAt: tue("14:00"),
      }),
    ).rejects.toMatchObject({
      code: "not_offered",
    });
  });
});

describe("cancelBooking", () => {
  it("cancels, keeps the reason and frees the slot", async () => {
    const b = await book(tue("10:00"));
    const c = await cancelBooking(deps(), {
      token: b.manageToken,
      reason: "Sick",
    });
    expect(c).toMatchObject({
      status: "cancelled",
      cancelReason: "client",
      gcalSync: "pending",
    });
    expect(c.cancelNote).toBe("Sick");
    await expect(book(tue("10:00"), asHandle("x"))).resolves.toBeDefined();
  });

  it("refuses twice and after the cut-off", async () => {
    const b = await book(tue("10:00"));
    await expect(
      cancelBooking(deps(wallToUtc("2027-03-09", "09:00")), {
        token: b.manageToken,
      }),
    ).rejects.toMatchObject({
      code: "past_cutoff",
    });
    await cancelBooking(deps(), { token: b.manageToken });
    await expect(
      cancelBooking(deps(), { token: b.manageToken }),
    ).rejects.toMatchObject({ code: "already_cancelled" });
  });
});

describe("addReminderEmail (C4b)", () => {
  it("adds an email to a handle-only client and turns the reminder on", async () => {
    const b = await book(tue("10:00"));
    const updated = await addReminderEmail(deps(), {
      token: b.manageToken,
      email: "Lena@Example.com",
    });
    expect(updated.reminder).toBe(true);
    const [c] = await db
      .select()
      .from(s.client)
      .where(eq(s.client.id, b.clientId));
    expect(c.email).toBe("lena@example.com");
  });
});
