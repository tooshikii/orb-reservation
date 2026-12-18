import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import * as s from "@/db/schema";
import { seed } from "@/db/seed";
import { wallToUtc } from "@/domain/time";
import {
  CalendarAuthError,
  CalendarNotConnectedError,
  type CalendarPort,
  FakeCalendar,
} from "@/ports/calendar";
import {
  cancelBooking,
  createOnlineBooking,
  rescheduleBooking,
} from "../booking/bookings";
import { runCalendarSync } from "../jobs/calendar-sync";
import { syncBooking } from "./sync";

const { db, close } = createDb(
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test",
);
afterAll(close);

const NOW = wallToUtc("2027-03-01", "09:00");
const tue = (time: string) => wallToUtc("2027-03-09", time);
const calendar = new FakeCalendar();
const deps = { db, calendar, now: NOW };

let seeded: Awaited<ReturnType<typeof seed>>;
beforeEach(async () => {
  calendar.reset();
  seeded = await seed(db, { now: NOW });
});

const book = () =>
  createOnlineBooking(deps, {
    slug: "sei",
    serviceId: seeded.services.cut.id,
    startsAt: tue("10:00"),
    details: {
      contact: "instagram",
      name: "Lena",
      instagramHandle: "lena.m",
      note: "Fringe too",
    },
  });

const row = async (id: string) => {
  const [b] = await db.select().from(s.booking).where(eq(s.booking.id, id));
  return b;
};

const failing = (err: Error): CalendarPort => ({
  getBusy: async () => [],
  upsertEvent: async () => {
    throw err;
  },
  deleteEvent: async () => {
    throw err;
  },
  listAppEvents: async () => [],
});

describe("syncBooking", () => {
  it("writes a new booking's event and marks it ok", async () => {
    const b = await book();
    expect(await syncBooking({ db, calendar }, b.id)).toBe("ok");
    const after = await row(b.id);
    expect(after.gcalSync).toBe("ok");
    const ev = calendar.events.get(after.gcalEventId ?? "");
    expect(ev).toMatchObject({
      title: "Cut · Lena",
      startsAt: tue("10:00"),
      pending: false,
    });
    expect(ev?.description).toContain("Fringe too");
    expect(ev?.description).toContain("@lena.m");
    // The stylist opens the booking from their calendar (S-08).
    expect(ev?.description).toContain(`/b/${b.manageToken.slice(0, 5)}-`);
  });

  it("moves the event on reschedule (key test 9)", async () => {
    const b = await book();
    await syncBooking({ db, calendar }, b.id);
    const eventId = (await row(b.id)).gcalEventId;
    await rescheduleBooking(deps, {
      token: b.manageToken,
      startsAt: tue("14:00"),
    });
    expect((await row(b.id)).gcalSync).toBe("pending");
    await syncBooking({ db, calendar }, b.id);
    expect(calendar.events.get(eventId ?? "")?.startsAt).toEqual(tue("14:00"));
    expect(calendar.events.size).toBe(1);
  });

  it("removes the event on cancel (key test 9)", async () => {
    const b = await book();
    await syncBooking({ db, calendar }, b.id);
    await cancelBooking(deps, { token: b.manageToken });
    expect(await syncBooking({ db, calendar }, b.id)).toBe("ok");
    expect(calendar.events.size).toBe(0);
    expect((await row(b.id)).gcalSync).toBe("ok");
  });

  it("keeps the booking and marks failed when Google fails", async () => {
    const b = await book();
    expect(
      await syncBooking({ db, calendar: failing(new Error("503")) }, b.id),
    ).toBe("failed");
    const after = await row(b.id);
    expect(after.status).toBe("confirmed");
    expect(after.gcalSync).toBe("failed");
  });

  it("marks failed on an auth error (key test 10)", async () => {
    const b = await book();
    const cal = failing(new CalendarAuthError(seeded.sei.id));
    expect(await syncBooking({ db, calendar: cal }, b.id)).toBe("failed");
    expect((await row(b.id)).status).toBe("confirmed");
  });

  it("leaves pending while no calendar is connected", async () => {
    const b = await book();
    const cal = failing(new CalendarNotConnectedError(seeded.sei.id));
    expect(await syncBooking({ db, calendar: cal }, b.id)).toBe("skipped");
    expect((await row(b.id)).gcalSync).toBe("pending");
  });

  it("does not mark ok if the booking changed meanwhile", async () => {
    const b = await book();
    const racing: CalendarPort = {
      ...calendar,
      getBusy: calendar.getBusy.bind(calendar),
      deleteEvent: calendar.deleteEvent.bind(calendar),
      listAppEvents: calendar.listAppEvents.bind(calendar),
      upsertEvent: async (cb) => {
        await db
          .update(s.booking)
          .set({ note: "changed", gcalSync: "pending" })
          .where(eq(s.booking.id, b.id));
        return calendar.upsertEvent(cb);
      },
    };
    expect(await syncBooking({ db, calendar: racing }, b.id)).toBe("stale");
    const after = await row(b.id);
    expect(after.gcalSync).toBe("pending");
    expect(after.gcalEventId).not.toBeNull();
  });
});

describe("Google owns length (ADR 0004)", () => {
  it("a re-push keeps a length dragged in Google; an app move resets it", async () => {
    const b = await book();
    await syncBooking({ db, calendar }, b.id);
    const eventId = (await row(b.id)).gcalEventId ?? "";
    // Sei drags 10:00–11:00 to 11:30 in Google; the sync job stores it.
    calendar.editEvent(eventId, { endsAt: tue("11:30") });
    await runCalendarSync({ db, calendar, now: NOW });
    expect((await row(b.id)).calendarEndsAt).toEqual(tue("11:30"));
    // Anything that re-writes the event (here a forced re-sync) keeps 11:30.
    await db
      .update(s.booking)
      .set({ gcalSync: "pending" })
      .where(eq(s.booking.id, b.id));
    await syncBooking({ db, calendar }, b.id);
    expect(calendar.events.get(eventId)?.endsAt).toEqual(tue("11:30"));
    // Moved in the app: back to the service length.
    await rescheduleBooking(deps, {
      token: b.manageToken,
      startsAt: tue("14:00"),
    });
    await syncBooking({ db, calendar }, b.id);
    expect(calendar.events.get(eventId)).toMatchObject({
      startsAt: tue("14:00"),
      endsAt: tue("15:00"),
    });
  });

  it("an end-only change stores the length; a moved start sets calendar_moved", async () => {
    const b = await book();
    await syncBooking({ db, calendar }, b.id);
    const eventId = (await row(b.id)).gcalEventId ?? "";
    calendar.editEvent(eventId, { endsAt: tue("11:30") });
    expect(await runCalendarSync({ db, calendar, now: NOW })).toMatchObject({
      resized: 1,
      moved: 0,
    });
    const resized = await row(b.id);
    expect(resized).toMatchObject({
      calendarMoved: false,
      startsAt: tue("10:00"),
    });
    expect(resized.updatedAt).toEqual((await row(b.id)).updatedAt);

    calendar.editEvent(eventId, {
      startsAt: tue("10:30"),
      endsAt: tue("11:30"),
    });
    expect(await runCalendarSync({ db, calendar, now: NOW })).toMatchObject({
      moved: 1,
    });
    const moved = await row(b.id);
    // OQ-03 default: the booking keeps the app time; S1 shows the flag.
    expect(moved).toMatchObject({
      calendarMoved: true,
      startsAt: tue("10:00"),
      calendarStartsAt: tue("10:30"),
    });
    // A re-push moves the event back and clears the flag.
    await db
      .update(s.booking)
      .set({ gcalSync: "pending" })
      .where(eq(s.booking.id, b.id));
    await syncBooking({ db, calendar }, b.id);
    expect((await row(b.id)).calendarMoved).toBe(false);
    expect(calendar.events.get(eventId)?.startsAt).toEqual(tue("10:00"));
  });
});
