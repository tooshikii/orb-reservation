import { setupServer } from "msw/node";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { CalendarAuthError, CalendarNotConnectedError } from "./errors";
import { GoogleCalendar, googleEventId } from "./google";
import type { CalendarBooking } from "./port";
import { fakeGoogleApi } from "./testing/google-api";

const google = fakeGoogleApi();
const server = setupServer(...google.handlers);
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());

const STYLIST = "s-1";
const at = (hhmm: string) => new Date(`2027-03-02T${hhmm}:00.000Z`);
const booking: CalendarBooking = {
  id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  stylistId: STYLIST,
  title: "Cut · Ana",
  startsAt: at("10:00"),
  endsAt: at("11:00"),
  description: "Note: hi",
  pending: false,
  gcalEventId: null,
};

let clock = 0;
let onAuthError = vi.fn(async (_id: string) => {});
let connected = true;

function adapter() {
  return new GoogleCalendar({
    clientId: "cid",
    clientSecret: "secret",
    stylist: async () =>
      connected ? { calendarId: "primary", refreshToken: "rt" } : null,
    onAuthError,
    now: () => clock,
  });
}

beforeEach(() => {
  google.state.events.clear();
  google.state.calls = [];
  google.state.listUrls = [];
  google.state.failWith = null;
  google.state.validRefreshTokens = new Set(["rt"]);
  clock = Date.parse("2027-03-01T08:00:00Z");
  onAuthError = vi.fn(async () => {});
  connected = true;
});

describe("GoogleCalendar events", () => {
  it("writes the event the spec asks for", async () => {
    const id = await adapter().upsertEvent(booking);
    expect(id).toBe(googleEventId(booking.id));
    expect(id).toMatch(/^[a-v0-9]{5,1024}$/);
    const ev = google.state.events.get(`primary/${id}`);
    expect(ev).toMatchObject({
      summary: "Cut · Ana",
      description: "Note: hi",
      start: { dateTime: "2027-03-02T10:00:00.000Z" },
      end: { dateTime: "2027-03-02T11:00:00.000Z" },
      transparency: "opaque",
      extendedProperties: { private: { orbBookingId: booking.id } },
    });
  });

  it("prefixes pending bookings", async () => {
    const id = await adapter().upsertEvent({ ...booking, pending: true });
    expect(google.state.events.get(`primary/${id}`)?.summary).toBe(
      "Pending: Cut · Ana",
    );
  });

  it("reuses one access token", async () => {
    const cal = adapter();
    await cal.upsertEvent(booking);
    await cal.deleteEvent({
      ...booking,
      gcalEventId: googleEventId(booking.id),
    });
    expect(google.state.issued).toBeGreaterThan(0);
    const before = google.state.issued;
    await cal.upsertEvent(booking);
    expect(google.state.issued).toBe(before);
  });

  it("throws when the stylist has no calendar", async () => {
    connected = false;
    await expect(adapter().upsertEvent(booking)).rejects.toBeInstanceOf(
      CalendarNotConnectedError,
    );
  });

  it("flags reconnect when Google refuses the refresh token", async () => {
    google.state.validRefreshTokens.clear();
    await expect(adapter().upsertEvent(booking)).rejects.toBeInstanceOf(
      CalendarAuthError,
    );
    expect(onAuthError).toHaveBeenCalledWith(STYLIST);
  });

  it("throws on a server error", async () => {
    google.state.failWith = 503;
    await expect(adapter().upsertEvent(booking)).rejects.toThrow(/503/);
    expect(onAuthError).not.toHaveBeenCalled();
  });

  it("puts Google's error body in the message, without the token", async () => {
    google.state.failWith = 400;
    const err = await adapter()
      .upsertEvent(booking)
      .catch((e: Error) => e);
    expect(String(err)).toContain("fake failure");
    expect(String(err)).not.toMatch(/Bearer|at-\d/);
  });
});

const dt = (hhmm: string) => ({ dateTime: at(hhmm).toISOString() });
const foreign = (
  from: string,
  to: string,
  extra: Parameters<typeof google.addForeign>[1] extends infer E
    ? Partial<E>
    : never = {},
) => google.addForeign("primary", { start: dt(from), end: dt(to), ...extra });

describe("GoogleCalendar listAppEvents", () => {
  it("returns only live app events (no bare property filter: Google 400s)", async () => {
    const cal = adapter();
    await cal.upsertEvent(booking);
    const other = "bbbbbbbb-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    await cal.upsertEvent({ ...booking, id: other });
    const gone = google.state.events.get(`primary/${googleEventId(other)}`);
    if (gone) gone.status = "cancelled";
    foreign("12:00", "13:00");
    expect(await cal.listAppEvents(STYLIST, at("00:00"), at("23:59"))).toEqual([
      { bookingId: booking.id, start: at("10:00"), end: at("11:00") },
    ]);
  });

  it("reads the calendar times of a moved and stretched app event", async () => {
    const cal = adapter();
    const id = await cal.upsertEvent(booking);
    const ev = google.state.events.get(`primary/${id}`);
    if (ev) {
      ev.start = dt("10:30");
      ev.end = dt("12:00");
    }
    expect(await cal.listAppEvents(STYLIST, at("00:00"), at("23:59"))).toEqual([
      { bookingId: booking.id, start: at("10:30"), end: at("12:00") },
    ]);
  });
});

describe("GoogleCalendar getBusy (event list)", () => {
  const range = [STYLIST, at("08:00"), at("20:00")] as const;

  it("is empty without a connected calendar", async () => {
    connected = false;
    expect(await adapter().getBusy(...range)).toEqual([]);
  });

  it("counts a Busy personal event as busy", async () => {
    foreign("09:00", "10:00");
    expect(await adapter().getBusy(...range)).toEqual([
      { start: at("09:00"), end: at("10:00") },
    ]);
  });

  it("ignores transparent, declined and cancelled events", async () => {
    foreign("09:00", "10:00", { transparency: "transparent" });
    foreign("11:00", "12:00", {
      attendees: [
        { self: true, responseStatus: "declined" },
        { email: "boss@example.com", responseStatus: "accepted" },
      ],
    });
    foreign("13:00", "14:00", { status: "cancelled" });
    foreign("15:00", "16:00", {
      attendees: [{ self: true, responseStatus: "accepted" }],
    });
    expect(await adapter().getBusy(...range)).toEqual([
      { start: at("15:00"), end: at("16:00") },
    ]);
  });

  it("all-day events follow the same rule (Berlin day)", async () => {
    google.addForeign("primary", {
      start: { date: "2027-03-02" },
      end: { date: "2027-03-03" },
      transparency: "transparent",
    });
    google.addForeign("primary", {
      start: { date: "2027-03-02" },
      end: { date: "2027-03-03" },
    });
    expect(await adapter().getBusy(...range)).toEqual([
      {
        start: new Date("2027-03-01T23:00:00Z"),
        end: new Date("2027-03-02T23:00:00Z"),
      },
    ]);
  });

  it("returns an app event stretched by 30 min at its Google times, with its booking id", async () => {
    const cal = adapter();
    const id = await cal.upsertEvent(booking);
    const ev = google.state.events.get(`primary/${id}`);
    if (ev) ev.end = dt("11:30");
    expect(await cal.getBusy(...range)).toEqual([
      { start: at("10:00"), end: at("11:30"), bookingId: booking.id },
    ]);
  });

  it("counts old transparent app events too", async () => {
    const cal = adapter();
    const id = await cal.upsertEvent(booking);
    const ev = google.state.events.get(`primary/${id}`);
    if (ev) ev.transparency = "transparent";
    expect(await cal.getBusy(...range)).toHaveLength(1);
  });

  it("never requests titles or descriptions", async () => {
    const cal = adapter();
    await cal.getBusy(...range);
    await cal.listAppEvents(...range);
    expect(google.state.listUrls).toHaveLength(2);
    for (const u of google.state.listUrls) {
      const fields = new URL(u).searchParams.get("fields") ?? "";
      expect(fields).not.toBe("");
      expect(fields).not.toMatch(/summary|description/);
    }
  });

  it("caches per stylist and range for 5 minutes; fresh skips the cache", async () => {
    foreign("09:00", "10:00");
    const cal = adapter();
    await cal.getBusy(...range);
    google.state.events.clear();
    expect(await cal.getBusy(...range)).toHaveLength(1);
    expect(await cal.getBusy(...range, { fresh: true })).toEqual([]);
    foreign("09:00", "10:00");
    clock += 5 * 60_000 + 1;
    expect(await cal.getBusy(...range)).toHaveLength(1);
    expect(google.state.listUrls).toHaveLength(3);
  });

  it("throws on failure so the caller can fall back", async () => {
    google.state.failWith = 500;
    await expect(adapter().getBusy(...range)).rejects.toThrow();
  });
});
