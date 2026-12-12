import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import * as s from "@/db/schema";
import { seed } from "@/db/seed";
import { wallToUtc } from "@/domain/time";
import { RecordingEmail } from "@/ports/email";
import {
  addClosedDate,
  getSalonSettings,
  inviteStylist,
  listStylists,
  removeClosedDate,
  saveSalon,
  sendInviteEmail,
  setBookingApproval,
} from "./admin";

const { db, close } = createDb(
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test",
);
afterAll(close);

const NOW = wallToUtc("2027-03-01", "09:00");
const email = new RecordingEmail();
beforeEach(async () => {
  email.reset();
  await seed(db, { now: NOW });
});

const kai = {
  name: "Kai",
  email: "kai@example.com",
  slug: "kai",
  instagramHandle: undefined,
};

describe("listStylists (A1)", () => {
  it("shows each stylist's state", async () => {
    const [sei] = await listStylists(db);
    expect(sei).toMatchObject({
      slug: "sei",
      status: "live",
      calendarStatus: "none",
      serviceCount: 3,
      hoursSet: true,
      email: "sei@orb.test",
    });
  });
});

describe("inviteStylist (A1, S-01)", () => {
  it("creates a user and a draft stylist", async () => {
    const r = await inviteStylist(db, kai);
    expect(r.ok).toBe(true);
    const list = await listStylists(db);
    expect(list.find((x) => x.slug === "kai")).toMatchObject({
      status: "draft",
      serviceCount: 0,
      hoursSet: false,
      email: "kai@example.com",
    });
    const [u] = await db
      .select()
      .from(s.user)
      .where(eq(s.user.email, "kai@example.com"));
    expect(u.role).toBe("stylist");
  });

  it("refuses a taken email or slug", async () => {
    expect(await inviteStylist(db, { ...kai, email: "sei@orb.test" })).toEqual({
      ok: false,
      error: "email_taken",
    });
    expect(await inviteStylist(db, { ...kai, slug: "sei" })).toEqual({
      ok: false,
      error: "slug_taken",
    });
    expect((await db.select().from(s.user)).map((u) => u.email)).not.toContain(
      "kai@example.com",
    );
  });

  it("makes the admin a stylist too when invited by their own email", async () => {
    const r = await inviteStylist(db, { ...kai, email: "admin@orb.test" });
    expect(r.ok).toBe(true);
    const [u] = await db
      .select()
      .from(s.user)
      .where(eq(s.user.email, "admin@orb.test"));
    expect(u.role).toBe("admin");
  });

  it("emails a sign-in link", async () => {
    await sendInviteEmail(
      { db, email, now: NOW },
      { name: "Kai", email: "kai@example.com" },
    );
    const [msg] = email.to("kai@example.com");
    expect(msg.subject).toMatch(/invite/i);
    expect(msg.html).toContain("/sign-in");
  });
});

describe("salon (A1)", () => {
  it("saves address and directions", async () => {
    await saveSalon(db, { address: "Oranienstr. 1", directions: "Ring twice" });
    expect(await getSalonSettings(db)).toMatchObject({
      address: "Oranienstr. 1",
      directions: "Ring twice",
    });
  });

  it("adds and removes closed days, sorted, once each", async () => {
    await addClosedDate(db, "2027-12-25");
    await addClosedDate(db, "2027-12-24");
    await addClosedDate(db, "2027-12-25");
    expect((await getSalonSettings(db)).closedDates).toEqual([
      "2027-12-24",
      "2027-12-25",
    ]);
    await removeClosedDate(db, "2027-12-24");
    expect((await getSalonSettings(db)).closedDates).toEqual(["2027-12-25"]);
  });

  it("toggles booking approval (OQ-01)", async () => {
    await setBookingApproval(db, true);
    expect((await getSalonSettings(db)).bookingApproval).toBe(true);
  });
});
