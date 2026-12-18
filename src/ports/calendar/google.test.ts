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
  google.state.busy.clear();
  google.state.calls = [];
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
      transparency: "transparent",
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

describe("GoogleCalendar listBookingIds", () => {
  const foreign = (id: string, status: "confirmed" | "cancelled") =>
    google.state.events.set(`primary/${id}`, {
      id,
      calendarId: "primary",
      status,
      summary: "Dentist",
      description: "",
      start: { dateTime: at("12:00").toISOString() },
      end: { dateTime: at("13:00").toISOString() },
    });

  it("returns only live app events (no bare property filter: Google 400s)", async () => {
    const cal = adapter();
    const id = await cal.upsertEvent(booking);
    await cal.upsertEvent({
      ...booking,
      id: "bbbbbbbb-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    });
    const gone = google.state.events.get(
      `primary/${googleEventId("bbbbbbbb-bbbb-4ccc-8ddd-eeeeeeeeeeee")}`,
    );
    if (gone) gone.status = "cancelled";
    foreign("dentist1", "confirmed");
    expect(await cal.listBookingIds(STYLIST, at("00:00"), at("23:59"))).toEqual(
      [booking.id],
    );
    expect(id).toBeTruthy();
  });
});

describe("GoogleCalendar getBusy", () => {
  it("is empty without a connected calendar", async () => {
    connected = false;
    expect(await adapter().getBusy(STYLIST, at("08:00"), at("20:00"))).toEqual(
      [],
    );
  });

  it("caches per stylist and range for 5 minutes", async () => {
    google.state.busy.set("primary", [
      { start: at("09:00").toISOString(), end: at("10:00").toISOString() },
    ]);
    const cal = adapter();
    await cal.getBusy(STYLIST, at("08:00"), at("20:00"));
    google.state.busy.clear();
    expect(await cal.getBusy(STYLIST, at("08:00"), at("20:00"))).toHaveLength(
      1,
    );
    clock += 5 * 60_000 + 1;
    expect(await cal.getBusy(STYLIST, at("08:00"), at("20:00"))).toEqual([]);
    expect(
      google.state.calls.filter((c) => c.includes("freeBusy")),
    ).toHaveLength(2);
  });

  it("throws on failure so the caller can fall back", async () => {
    google.state.failWith = 500;
    await expect(
      adapter().getBusy(STYLIST, at("08:00"), at("20:00")),
    ).rejects.toThrow();
  });
});
