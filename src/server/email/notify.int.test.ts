import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import * as s from "@/db/schema";
import { seed } from "@/db/seed";
import { wallToUtc } from "@/domain/time";
import { FakeCalendar } from "@/ports/calendar";
import { type EmailPort, RecordingEmail } from "@/ports/email";
import {
  cancelBooking,
  createOnlineBooking,
  rescheduleBooking,
} from "../booking/bookings";
import { sendBookingEmails } from "./notify";
import { markNeedsReconnect } from "./reconnect";

const { db, close } = createDb(
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test",
);
afterAll(close);

const NOW = wallToUtc("2027-03-01", "09:00");
const tue = (time: string) => wallToUtc("2027-03-09", time);
const calendar = new FakeCalendar();
const email = new RecordingEmail();
const deps = { db, calendar, email, now: NOW };

let seeded: Awaited<ReturnType<typeof seed>>;
beforeEach(async () => {
  email.reset();
  seeded = await seed(db, { now: NOW });
});

const book = (details: Parameters<typeof createOnlineBooking>[1]["details"]) =>
  createOnlineBooking(deps, {
    slug: "sei",
    serviceId: seeded.services.cut.id,
    startsAt: tue("10:00"),
    details,
  });
const byEmail = {
  contact: "email" as const,
  name: "Lena Meyer",
  email: "lena@example.com",
  reminder: false,
};
const byHandle = {
  contact: "instagram" as const,
  name: "Jo",
  instagramHandle: "jo.new",
};

describe("sendBookingEmails", () => {
  it("booking with email: confirmation to client, notice to stylist", async () => {
    const b = await book(byEmail);
    expect(await sendBookingEmails(deps, b.id, { type: "booked" })).toEqual({
      client: "sent",
      stylist: "sent",
    });
    const [conf] = email.to("lena@example.com");
    expect(conf.subject).toBe("Booked: Cut, Tue 9 Mar at 10:00");
    expect(conf.attachments?.[0].filename).toBe("orb-booking.ics");
    expect(conf.html).toContain(`/b/${b.manageToken.slice(0, 5)}-`);
    const [notice] = email.to("sei@orb.test");
    expect(notice.subject).toMatch(/^New booking: Cut · Lena Meyer/);
  });

  it("handle-only booking sends no client email", async () => {
    const b = await book(byHandle);
    expect(await sendBookingEmails(deps, b.id, { type: "booked" })).toEqual({
      client: "none",
      stylist: "sent",
    });
    expect(email.sent).toHaveLength(1);
    expect(email.sent[0].text).toContain("@jo.new · no email given");
  });

  it("returning client booking by handle gets no client email (testing.md #6)", async () => {
    // Earlier booking by email: the client record now holds both contacts.
    await book({ ...byEmail, email: "jo@example.com", name: "Jo" });
    await db
      .update(s.client)
      .set({ instagramHandle: "jo.new" })
      .where(eq(s.client.email, "jo@example.com"));
    const b = await createOnlineBooking(deps, {
      slug: "sei",
      serviceId: seeded.services.cut.id,
      startsAt: tue("14:00"),
      details: byHandle,
    });
    expect(b.contact).toBe("instagram");
    expect(await sendBookingEmails(deps, b.id, { type: "booked" })).toEqual({
      client: "none",
      stylist: "sent",
    });
    await cancelBooking(deps, { token: b.manageToken });
    expect(
      (await sendBookingEmails(deps, b.id, { type: "cancelled" })).client,
    ).toBe("none");
    expect(email.to("jo@example.com")).toHaveLength(0);
  });

  it("sends each email once", async () => {
    const b = await book(byEmail);
    await sendBookingEmails(deps, b.id, { type: "booked" });
    await sendBookingEmails(deps, b.id, { type: "booked" });
    expect(email.sent).toHaveLength(2);
  });

  it("change and cancel email client and stylist", async () => {
    const b = await book(byEmail);
    const moved = await rescheduleBooking(deps, {
      token: b.manageToken,
      startsAt: tue("14:00"),
    });
    await sendBookingEmails(deps, b.id, {
      type: "changed",
      previousStartsAt: moved.previousStartsAt,
    });
    await cancelBooking(deps, { token: b.manageToken, reason: "Sick" });
    await sendBookingEmails(deps, b.id, { type: "cancelled" });

    expect(email.to("lena@example.com").map((m) => m.subject)).toEqual([
      "Moved: Cut, Tue 9 Mar at 14:00",
      "Cancelled: Cut, Tue 9 Mar at 14:00",
    ]);
    const [movedNote, cancelNote] = email.to("sei@orb.test");
    expect(movedNote.text).toContain("Tue 9 Mar, 10:00 → Tue 9 Mar, 14:00");
    expect(cancelNote.text).toContain("Reason: Sick");
  });

  it("a change by the stylist emails only the client", async () => {
    const b = await book(byEmail);
    await cancelBooking(deps, { token: b.manageToken });
    expect(
      await sendBookingEmails(deps, b.id, { type: "cancelled", by: "stylist" }),
    ).toEqual({ client: "sent", stylist: "none" });
  });

  it("a time that needs approval: client gets request sent", async () => {
    await createOnlineBooking(deps, {
      slug: "sei",
      serviceId: seeded.services.bleach.id,
      startsAt: tue("10:00"),
      details: { contact: "instagram", name: "Bea", instagramHandle: "bea" },
    });
    const b = await createOnlineBooking(deps, {
      slug: "sei",
      serviceId: seeded.services.cut.id,
      startsAt: tue("11:30"),
      details: byEmail,
    });
    expect(b.status).toBe("pending");
    await sendBookingEmails(deps, b.id, { type: "booked" });
    expect(email.to("lena@example.com")[0].subject).toMatch(/^Request sent/);
    expect(email.to("sei@orb.test")[0].subject).toMatch(/^New request/);
  });

  it("a failing provider never throws", async () => {
    const broken: EmailPort = {
      send: async () => {
        throw new Error("down");
      },
    };
    const b = await book(byEmail);
    expect(
      await sendBookingEmails({ db, email: broken, now: NOW }, b.id, {
        type: "booked",
      }),
    ).toEqual({ client: "failed", stylist: "failed" });
  });
});

describe("markNeedsReconnect", () => {
  it("sets needs_reconnect and emails the stylist once", async () => {
    await db
      .update(s.stylist)
      .set({ calendarStatus: "connected" })
      .where(eq(s.stylist.id, seeded.sei.id));
    expect(await markNeedsReconnect(deps, seeded.sei.id)).toBe("sent");
    expect(await markNeedsReconnect(deps, seeded.sei.id)).toBe("none");
    const [st] = await db
      .select()
      .from(s.stylist)
      .where(eq(s.stylist.id, seeded.sei.id));
    expect(st.calendarStatus).toBe("needs_reconnect");
    expect(email.to("sei@orb.test").map((m) => m.subject)).toEqual([
      "Reconnect your Google Calendar",
    ]);
  });
});
