import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import * as s from "@/db/schema";
import { seed } from "@/db/seed";
import { wallToUtc } from "@/domain/time";
import { FakeCalendar } from "@/ports/calendar";
import { type EmailPort, RecordingEmail } from "@/ports/email";
import {
  addReminderEmail,
  createOnlineBooking,
  rescheduleBooking,
} from "../booking/bookings";
import { runReminders } from "./reminders";

const { db, close } = createDb(
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test",
);
afterAll(close);

/** Seed: Mia (email, reminder ticked) Wed 3 Mar 11:00; Jo (handle) Thu 4 Mar 10:00. */
const SEED_NOW = wallToUtc("2027-03-01", "09:00");
/** 23 h 30 before Mia's booking. */
const DUE = wallToUtc("2027-03-02", "11:30");
const email = new RecordingEmail();
const calendar = new FakeCalendar();

let seeded: Awaited<ReturnType<typeof seed>>;
beforeEach(async () => {
  email.reset();
  seeded = await seed(db, { now: SEED_NOW });
});

const run = (now: Date, port: EmailPort = email) =>
  runReminders({ db, email: port, now });

describe("reminders job", () => {
  it("sends only when ticked, with an email, inside the window", async () => {
    expect(await run(wallToUtc("2027-03-02", "10:30"))).toEqual({
      sent: 0,
      failed: 0,
    });
    expect(await run(DUE)).toEqual({ sent: 1, failed: 0 });
    const [m] = email.sent;
    expect(m.to).toBe("mia@example.com");
    expect(m.subject).toBe("Tomorrow: Cut at 11:00");
    expect(m.text).toContain("[Musterstraße 1, 10999 Berlin]");
    expect(m.html).toContain("/b/");
  });

  it("sends once", async () => {
    await run(DUE);
    expect(await run(new Date(DUE.getTime() + 15 * 60_000))).toEqual({
      sent: 0,
      failed: 0,
    });
    expect(email.sent).toHaveLength(1);
    const [b] = await db
      .select()
      .from(s.booking)
      .where(eq(s.booking.reminder, true));
    expect(b.reminderSentAt).toEqual(DUE);
  });

  it("retries after a failed send", async () => {
    const broken: EmailPort = {
      send: async () => {
        throw new Error("down");
      },
    };
    expect(await run(DUE, broken)).toEqual({ sent: 0, failed: 1 });
    expect(await run(DUE)).toEqual({ sent: 1, failed: 0 });
  });

  it("skips an email booking without the box ticked", async () => {
    await db.update(s.booking).set({ reminder: false });
    expect((await run(DUE)).sent).toBe(0);
  });

  it("skips cancelled bookings", async () => {
    await db
      .update(s.booking)
      .set({ status: "cancelled", cancelReason: "client" });
    expect((await run(DUE)).sent).toBe(0);
  });

  it("C4b reminder opt-in feeds the job", async () => {
    const tue = (t: string) => wallToUtc("2027-03-09", t);
    const b = await createOnlineBooking(
      { db, calendar, now: SEED_NOW },
      {
        slug: "sei",
        serviceId: seeded.services.cut.id,
        startsAt: tue("10:00"),
        details: { contact: "instagram", name: "Jo", instagramHandle: "jo.x" },
      },
    );
    const dayBefore = wallToUtc("2027-03-08", "10:15");
    expect((await run(dayBefore)).sent).toBe(0);
    await addReminderEmail(
      { db, calendar, now: SEED_NOW },
      { token: b.manageToken, email: "jo@example.com" },
    );
    expect((await run(dayBefore)).sent).toBe(1);
    expect(email.to("jo@example.com")).toHaveLength(1);
  });

  it("a moved booking gets a new reminder", async () => {
    const [mia] = await db
      .select()
      .from(s.booking)
      .where(eq(s.booking.reminder, true));
    await run(DUE);
    await rescheduleBooking(
      { db, calendar, now: SEED_NOW },
      { token: mia.manageToken, startsAt: wallToUtc("2027-03-10", "11:00") },
    );
    expect((await run(wallToUtc("2027-03-09", "11:30"))).sent).toBe(1);
    expect(email.sent).toHaveLength(2);
  });
});
