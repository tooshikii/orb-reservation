/** One behaviour suite for every CalendarPort adapter (fake and Google over MSW). */
import { setupServer } from "msw/node";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Interval } from "@/domain/availability/types";
import { FakeCalendar } from "./fake";
import { GoogleCalendar } from "./google";
import type { CalendarBooking, CalendarPort } from "./port";
import { fakeGoogleApi } from "./testing/google-api";

const STYLIST = "11111111-1111-4111-8111-111111111111";
const at = (hhmm: string) => new Date(`2027-03-02T${hhmm}:00.000Z`);

const booking = (over: Partial<CalendarBooking> = {}): CalendarBooking => ({
  id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  stylistId: STYLIST,
  title: "Cut · Ana",
  startsAt: at("10:00"),
  endsAt: at("11:00"),
  description: "Note: hi",
  pending: false,
  gcalEventId: null,
  ...over,
});

type Harness = {
  port: CalendarPort;
  seedBusy(i: Interval): void;
  deleteInCalendar(eventId: string): void;
};

const google = fakeGoogleApi();
const server = setupServer(...google.handlers);
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());

const fake = new FakeCalendar();

const adapters: [string, () => Harness][] = [
  [
    "FakeCalendar",
    () => {
      fake.reset();
      return {
        port: fake,
        seedBusy: (i) => fake.addBusy(STYLIST, i),
        deleteInCalendar: (id) => fake.events.delete(id),
      };
    },
  ],
  [
    "GoogleCalendar",
    () => {
      google.state.events.clear();
      google.state.validRefreshTokens = new Set(["rt"]);
      return {
        port: new GoogleCalendar({
          clientId: "cid",
          clientSecret: "secret",
          stylist: async () => ({ calendarId: "primary", refreshToken: "rt" }),
          onAuthError: async () => {},
        }),
        seedBusy: (i) =>
          google.addForeign("primary", {
            start: { dateTime: i.start.toISOString() },
            end: { dateTime: i.end.toISOString() },
          }),
        deleteInCalendar: (id) => {
          const ev = google.state.events.get(`primary/${id}`);
          if (ev) ev.status = "cancelled";
        },
      };
    },
  ],
];

describe.each(adapters)("CalendarPort contract: %s", (_name, make) => {
  let h: Harness;
  beforeEach(() => {
    h = make();
  });
  const day = { from: at("00:00"), to: at("23:59") };
  const ids = async (from: Date, to: Date) =>
    (await h.port.listAppEvents(STYLIST, from, to)).map((e) => e.bookingId);

  it("creates an event and lists it by booking id", async () => {
    const id = await h.port.upsertEvent(booking());
    expect(id).toBeTruthy();
    expect(await ids(day.from, day.to)).toEqual([booking().id]);
  });

  it("moves an event in place (same id)", async () => {
    const id = await h.port.upsertEvent(booking());
    const moved = await h.port.upsertEvent(
      booking({ gcalEventId: id, startsAt: at("14:00"), endsAt: at("15:00") }),
    );
    expect(moved).toBe(id);
    expect(await ids(at("09:00"), at("12:00"))).toEqual([]);
    expect(await ids(at("13:00"), at("16:00"))).toEqual([booking().id]);
  });

  it("deletes an event; deleting twice is fine", async () => {
    const id = await h.port.upsertEvent(booking());
    await h.port.deleteEvent(booking({ gcalEventId: id }));
    await h.port.deleteEvent(booking({ gcalEventId: id }));
    expect(await ids(day.from, day.to)).toEqual([]);
  });

  it("re-creates an event deleted in the calendar", async () => {
    const id = await h.port.upsertEvent(booking());
    h.deleteInCalendar(id);
    expect(await ids(day.from, day.to)).toEqual([]);
    await h.port.upsertEvent(booking({ gcalEventId: id }));
    expect(await ids(day.from, day.to)).toEqual([booking().id]);
  });

  it("lists app events at their calendar times and as busy time", async () => {
    await h.port.upsertEvent(booking());
    expect(await h.port.listAppEvents(STYLIST, day.from, day.to)).toEqual([
      { bookingId: booking().id, start: at("10:00"), end: at("11:00") },
    ]);
    expect(await h.port.getBusy(STYLIST, day.from, day.to)).toEqual([
      { bookingId: booking().id, start: at("10:00"), end: at("11:00") },
    ]);
  });

  it("returns busy time that overlaps the range", async () => {
    h.seedBusy({ start: at("09:00"), end: at("10:30") });
    h.seedBusy({ start: at("20:00"), end: at("21:00") });
    expect(await h.port.getBusy(STYLIST, at("08:00"), at("12:00"))).toEqual([
      { start: at("09:00"), end: at("10:30") },
    ]);
  });
});
