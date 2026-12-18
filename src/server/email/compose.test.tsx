import { describe, expect, it } from "vitest";
import { wallToUtc } from "@/domain/time";
import { RecordingEmail } from "@/ports/email";
import {
  type BookingView,
  clientEmail,
  clientKindFor,
  reconnectEmail,
  stylistNotice,
} from "./compose";

const NOW = wallToUtc("2027-03-08", "16:00");
const start = wallToUtc("2027-03-09", "16:00");
const ctx = { appUrl: "https://orb.test", now: NOW };

const view = (
  over: {
    booking?: Partial<BookingView["booking"]>;
    client?: Partial<BookingView["client"]>;
  } = {},
): BookingView => ({
  booking: {
    id: "b1",
    stylistId: "s1",
    serviceId: "sv1",
    clientId: "c1",
    serviceName: "Cut",
    priceCents: 6000,
    priceFrom: false,
    startsAt: start,
    endsAt: new Date(start.getTime() + 3_600_000),
    status: "confirmed",
    cancelReason: null,
    cancelNote: null,
    source: "online",
    contact: "email",
    reminder: true,
    reminderSentAt: null,
    emailBouncedAt: null,
    note: null,
    manageToken: "k7m2qx9prt",
    pendingExpiresAt: null,
    needsApproval: false,
    calendarStartsAt: null,
    calendarEndsAt: null,
    calendarMoved: false,
    gcalEventId: null,
    gcalSync: "ok",
    privacyNoticeVersion: "v",
    createdAt: NOW,
    updatedAt: NOW,
    ...over.booking,
  },
  stylist: {
    id: "s1",
    userId: "u1",
    slug: "sei",
    displayName: "Sei",
    instagramHandle: "sei.hair",
    photoUrl: null,
    accent: "acid",
    status: "live",
    googleCalendarId: null,
    googleRefreshToken: null,
    calendarStatus: "none",
    priority: null,
    createdAt: NOW,
    updatedAt: NOW,
  },
  client: {
    id: "c1",
    name: "Lena Meyer",
    email: "lena@example.com",
    instagramHandle: null,
    lastBookingAt: null,
    createdAt: NOW,
    ...over.client,
  },
  salon: { address: "Musterstraße 1, Berlin", directions: "Ring ORB" },
  stylistEmail: "sei@orb.test",
});

const rendered = async (msg: ReturnType<typeof clientEmail>) => {
  const rec = new RecordingEmail();
  if (!msg) throw new Error("no message");
  await rec.send(msg);
  return rec.sent[0];
};

describe("clientEmail", () => {
  it("confirmation follows C5: subject, sender, card, links, .ics", async () => {
    const m = await rendered(clientEmail(view(), "confirmation", ctx));
    expect(m.subject).toBe("Booked: Cut, Tue 9 Mar at 16:00");
    expect(m.fromName).toBe("Sei at ORB");
    expect(m.idempotencyKey).toBe("b1:confirmation:1");
    expect(m.text).toContain("Hi Lena, you're booked with +SEI.");
    expect(m.text).toContain("Cut · about 1 h · €60");
    expect(m.html).toContain("https://orb.test/b/k7m2q-x9prt");
    expect(m.html).toContain("https://orb.test/privacy");
    expect(m.html).toContain("#D4FF3A");
    expect(m.text).toContain("until 24 h before");
    expect(m.attachments?.[0].content).toContain("DTSTART:20270309T150000Z");
  });

  it("handle booking gets no email even if the client record has one", () => {
    const v = view({
      booking: { contact: "instagram", reminder: false },
      client: { instagramHandle: "lena.m" },
    });
    for (const kind of [
      "confirmation",
      "changed",
      "cancelled",
      "reminder",
    ] as const)
      expect(clientEmail(v, kind, ctx)).toBeNull();
  });

  it("handle booking gets the reminder it opted into", () => {
    const v = view({ booking: { contact: "instagram", reminder: true } });
    expect(clientEmail(v, "reminder", ctx)).not.toBeNull();
    expect(clientEmail(v, "confirmation", ctx)).toBeNull();
  });

  it("returns null without a client email", () => {
    expect(
      clientEmail(
        view({ client: { email: null, instagramHandle: "jo" } }),
        "confirmation",
        ctx,
      ),
    ).toBeNull();
  });

  it("reminder subject says Tomorrow and has no attachment", async () => {
    const m = await rendered(clientEmail(view(), "reminder", ctx));
    expect(m.subject).toBe("Tomorrow: Cut at 16:00");
    expect(m.idempotencyKey).toBe(`b1:reminder:${start.getTime()}`);
    expect(m.attachments).toBeUndefined();
    expect(m.text).toContain("Musterstraße 1, Berlin");
  });

  it("pending booking gets a request-sent email", async () => {
    const m = await rendered(
      clientEmail(
        view({ booking: { status: "pending" } }),
        clientKindFor(view({ booking: { status: "pending" } }), {
          type: "booked",
        }),
        ctx,
      ),
    );
    expect(m.subject).toMatch(/^Request sent: Cut/);
    expect(m.text).toContain("Sei confirms within 24 h.");
  });

  it("approved is a confirmation with the .ics; no stylist notice", async () => {
    const m = await rendered(
      clientEmail(view(), clientKindFor(view(), { type: "approved" }), ctx),
    );
    expect(m.subject).toMatch(/^Confirmed: Cut/);
    expect(m.attachments).toHaveLength(1);
    expect(stylistNotice(view(), { type: "approved" }, ctx)).toBeNull();
  });

  it("declined and expired strike the time and link to book another", async () => {
    for (const type of ["declined", "expired"] as const) {
      const v = view({ booking: { status: "cancelled", cancelReason: type } });
      const m = await rendered(clientEmail(v, clientKindFor(v, { type }), ctx));
      expect(m.subject).toMatch(
        type === "declined" ? /^Not possible: Cut/ : /^Request ended: Cut/,
      );
      expect(m.html).toContain('href="https://orb.test/sei"');
      expect(m.attachments ?? []).toHaveLength(0);
      expect(stylistNotice(v, { type }, ctx)).toBeNull();
    }
  });

  it("cancelled links back to the stylist page", async () => {
    const m = await rendered(
      clientEmail(view(), clientKindFor(view(), { type: "cancelled" }), ctx),
    );
    expect(m.subject).toMatch(/^Cancelled: Cut/);
    expect(m.html).toContain('href="https://orb.test/sei"');
    expect(m.html).not.toContain("/b/k7m2q-x9prt");
  });
});

describe("stylistNotice", () => {
  it("handle-only booking says no email given", async () => {
    const m = await rendered(
      stylistNotice(
        view({ client: { email: null, instagramHandle: "jo.berlin" } }),
        { type: "booked" },
        ctx,
      ),
    );
    expect(m.to).toBe("sei@orb.test");
    expect(m.fromName).toBe("Sei at ORB");
    expect(m.subject).toBe("New booking: Cut · Lena Meyer, Tue 9 Mar at 16:00");
    expect(m.text).toContain("@jo.berlin · no email given");
  });

  it("changed shows old and new time; cancelled shows the reason", async () => {
    const moved = await rendered(
      stylistNotice(
        view(),
        { type: "changed", previousStartsAt: wallToUtc("2027-03-10", "11:00") },
        ctx,
      ),
    );
    expect(moved.text).toContain("Wed 10 Mar, 11:00 → Tue 9 Mar, 16:00");
    const cancelled = await rendered(
      stylistNotice(
        view({ booking: { cancelNote: "Sick" } }),
        { type: "cancelled" },
        ctx,
      ),
    );
    expect(cancelled.text).toContain("Reason: Sick");
  });
});

describe("reconnectEmail", () => {
  it("links to sign-in", async () => {
    const m = await rendered(
      reconnectEmail({ id: "s1", displayName: "Sei" }, "sei@orb.test", ctx),
    );
    expect(m.subject).toBe("Reconnect your Google Calendar");
    expect(m.fromName).toBe("Sei at ORB");
    expect(m.html).toContain("https://orb.test/sign-in");
  });
});
