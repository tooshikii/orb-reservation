import { eq } from "drizzle-orm";
import { setupServer } from "msw/node";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import * as s from "@/db/schema";
import { seed } from "@/db/seed";
import { wallToUtc } from "@/domain/time";
import { FakeCalendar, GoogleCalendar } from "@/ports/calendar";
import { fakeGoogleApi } from "@/ports/calendar/testing/google-api";
import { runCalendarSync } from "./calendar-sync";

const { db, close } = createDb(
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test",
);
afterAll(close);

const NOW = wallToUtc("2027-03-01", "09:00");
const calendar = new FakeCalendar();
const deps = { db, calendar, now: NOW };

let seeded: Awaited<ReturnType<typeof seed>>;
beforeEach(async () => {
  calendar.reset();
  seeded = await seed(db, { now: NOW });
});

const bookings = () => db.select().from(s.booking);

describe("calendar-sync job", () => {
  it("syncs every pending and failed booking", async () => {
    await db.update(s.booking).set({ gcalSync: "failed" });
    const all = await bookings();
    expect(all.length).toBeGreaterThan(0);
    const res = await runCalendarSync(deps);
    expect(res.synced).toBe(all.length);
    expect((await bookings()).every((b) => b.gcalSync === "ok")).toBe(true);
    expect(calendar.events.size).toBe(
      all.filter((b) => b.status !== "cancelled").length,
    );
  });

  it("is idempotent", async () => {
    await runCalendarSync(deps);
    const size = calendar.events.size;
    const res = await runCalendarSync(deps);
    expect(res).toMatchObject({ synced: 0, recreated: 0 });
    expect(calendar.events.size).toBe(size);
  });

  it("skips stylists who must reconnect", async () => {
    await db
      .update(s.stylist)
      .set({ calendarStatus: "needs_reconnect" })
      .where(eq(s.stylist.id, seeded.sei.id));
    const res = await runCalendarSync(deps);
    expect(res.synced).toBe(0);
    expect(calendar.events.size).toBe(0);
  });

  it("re-creates an event deleted in the calendar", async () => {
    await runCalendarSync(deps);
    const [first] = [...calendar.events.keys()];
    calendar.events.delete(first);
    const res = await runCalendarSync(deps);
    expect(res.recreated).toBe(1);
    expect(calendar.events.has(first)).toBe(true);
  });

  it("does not re-create events for past bookings", async () => {
    await runCalendarSync(deps);
    const later = { ...deps, now: wallToUtc("2027-06-01", "09:00") };
    calendar.events.clear();
    expect((await runCalendarSync(later)).recreated).toBe(0);
  });
});

describe("calendar-sync job against Google (MSW)", () => {
  const google = fakeGoogleApi();
  const server = setupServer(...google.handlers);
  beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
  afterAll(() => server.close());

  it("re-queues and re-pushes an event deleted in Google", async () => {
    google.state.events.clear();
    google.state.validRefreshTokens = new Set(["rt"]);
    const gcal = new GoogleCalendar({
      clientId: "cid",
      clientSecret: "secret",
      stylist: async () => ({ calendarId: "primary", refreshToken: "rt" }),
      onAuthError: async () => {},
    });
    const gdeps = { db, calendar: gcal, now: NOW };
    await runCalendarSync(gdeps);
    const [first] = [...google.state.events.values()];
    first.status = "cancelled";
    const res = await runCalendarSync(gdeps);
    expect(res.recreated).toBe(1);
    expect(google.state.events.get(`primary/${first.id}`)?.status).toBe(
      "confirmed",
    );
  });
});
