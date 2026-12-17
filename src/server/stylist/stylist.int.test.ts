import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import * as s from "@/db/schema";
import { seed } from "@/db/seed";
import { addDays, wallToUtc } from "@/domain/time";
import { getHome, setAccent } from "./home";
import { getHours, saveHours } from "./hours";
import {
  createService,
  getService,
  listServices,
  moveService,
  setServiceHidden,
  updateService,
} from "./services";
import { getStaff } from "./staff";
import { addTimeOff, listTimeOff, removeTimeOff } from "./time-off";

const { db, close } = createDb(
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test",
);
afterAll(close);

/** Monday 2027-03-01 09:00 Berlin. Seed bookings: Wed 3 11:00 cut, Thu 4 10:00 bleach + 11:00 trim. */
const NOW = wallToUtc("2027-03-01", "09:00");
let seeded: Awaited<ReturnType<typeof seed>>;
let seiId: string;
beforeEach(async () => {
  seeded = await seed(db, { now: NOW });
  seiId = seeded.sei.id;
});

const status = async () =>
  (await db.select().from(s.stylist).where(eq(s.stylist.id, seiId)))[0].status;

const svc = {
  name: "Colour",
  description: "Full colour",
  priceCents: 9000,
  priceFrom: true,
  durationMin: 90,
  longService: false,
  openingMin: null,
  hidden: false,
};

describe("getStaff", () => {
  it("loads a stylist's user and stylist rows", async () => {
    const staff = await getStaff(db, seeded.sei.userId);
    expect(staff?.stylist?.slug).toBe("sei");
    expect(staff?.isAdmin).toBe(false);
  });

  it("an admin without a stylist row has none", async () => {
    const staff = await getStaff(db, seeded.admin.id);
    expect(staff).toMatchObject({ isAdmin: true, stylist: null });
  });
});

describe("services (S2, S3)", () => {
  it("adds at the end of the list", async () => {
    await createService(db, seiId, svc);
    const list = await listServices(db, seiId);
    expect(list.map((x) => x.name)).toEqual([
      "Fringe trim",
      "Cut",
      "Bleach + tone",
      "Colour",
    ]);
  });

  it("moves a service up and down", async () => {
    await moveService(db, seiId, seeded.services.bleach.id, "up");
    expect((await listServices(db, seiId)).map((x) => x.name)).toEqual([
      "Fringe trim",
      "Bleach + tone",
      "Cut",
    ]);
    await moveService(db, seiId, seeded.services.trim.id, "up"); // already first
    await moveService(db, seiId, seeded.services.trim.id, "down");
    expect((await listServices(db, seiId)).map((x) => x.name)).toEqual([
      "Bleach + tone",
      "Fringe trim",
      "Cut",
    ]);
  });

  it("edits only the stylist's own service", async () => {
    const [other] = await db
      .insert(s.user)
      .values({ name: "Kai", email: "kai@orb.test" })
      .returning();
    const [kai] = await db
      .insert(s.stylist)
      .values({ userId: other.id, slug: "kai", displayName: "Kai" })
      .returning();
    expect(
      await updateService(db, kai.id, seeded.services.cut.id, svc),
    ).toBeNull();
    expect(await getService(db, kai.id, seeded.services.cut.id)).toBeNull();
    const updated = await updateService(db, seiId, seeded.services.cut.id, {
      ...svc,
      name: "Cut + style",
    });
    expect(updated?.name).toBe("Cut + style");
  });

  it("hiding every service takes the page back to draft, showing one makes it live", async () => {
    for (const x of Object.values(seeded.services))
      await updateService(db, seiId, x.id, { ...x, hidden: true });
    expect(await status()).toBe("draft");
    await updateService(db, seiId, seeded.services.cut.id, {
      ...seeded.services.cut,
      hidden: false,
    });
    expect(await status()).toBe("live");
  });

  it("S2 switch hides and shows one service, own services only", async () => {
    const cut = seeded.services.cut.id;
    expect(await setServiceHidden(db, seiId, cut, true)).toBe(true);
    expect((await getService(db, seiId, cut))?.hidden).toBe(true);
    expect(await setServiceHidden(db, seiId, cut, false)).toBe(true);
    expect((await getService(db, seiId, cut))?.hidden).toBe(false);
    expect(await setServiceHidden(db, seeded.admin.id, cut, true)).toBe(false);
  });
});

describe("hours (S4)", () => {
  it("replaces the week and lists bookings now outside it", async () => {
    // Drop Wednesday; Thursday ends at 11:00, so the bleach (10:00–12:30) is outside.
    const result = await saveHours({ db, now: NOW }, seiId, {
      startsWeek: "this",
      ranges: [
        {
          weekday: 2,
          startTime: "10:00",
          endTime: "19:00",
          everyOtherWeek: false,
        },
        {
          weekday: 4,
          startTime: "10:00",
          endTime: "11:00",
          everyOtherWeek: false,
        },
        {
          weekday: 4,
          startTime: "11:00",
          endTime: "11:30",
          everyOtherWeek: true,
        },
      ],
    });
    expect(result.outside.map((b) => b.serviceName).sort()).toEqual([
      "Bleach + tone",
      "Cut",
    ]);
    const hours = await getHours(db, seiId);
    expect(hours).toHaveLength(3);
    // Every-other-week anchored on this week's Monday.
    expect(hours.find((h) => h.everyOtherWeek)?.anchorDate).toBe("2027-03-01");
    expect(hours.find((h) => !h.everyOtherWeek)?.anchorDate).toBeNull();
  });

  it("anchors on next week when asked", async () => {
    await saveHours({ db, now: NOW }, seiId, {
      startsWeek: "next",
      ranges: [
        {
          weekday: 2,
          startTime: "10:00",
          endTime: "19:00",
          everyOtherWeek: true,
        },
      ],
    });
    expect((await getHours(db, seiId))[0].anchorDate).toBe("2027-03-08");
  });

  it("no hours at all takes the page to draft", async () => {
    await saveHours({ db, now: NOW }, seiId, {
      startsWeek: "this",
      ranges: [],
    });
    expect(await status()).toBe("draft");
  });
});

describe("time off (S5)", () => {
  it("adds, lists coming up, and warns about bookings in the range", async () => {
    const r = await addTimeOff(db, seiId, NOW, {
      kind: "off",
      start: wallToUtc("2027-03-04", "00:00"),
      end: wallToUtc("2027-03-05", "00:00"),
      note: "Doctor",
    });
    expect(r.clashes.map((b) => b.serviceName).sort()).toEqual([
      "Bleach + tone",
      "Fringe trim",
    ]);
    const list = await listTimeOff(db, seiId, NOW);
    expect(list.map((x) => x.note)).toEqual(["Doctor", "Holiday"]);
  });

  it("warns about a long service whose open part meets the time off", async () => {
    // Bleach 10:00: soft 11–13 (the client is still in the chair); the trim sits 11:00–11:20.
    const r = await addTimeOff(db, seiId, NOW, {
      kind: "off",
      start: wallToUtc("2027-03-04", "11:00"),
      end: wallToUtc("2027-03-04", "11:45"),
      note: null,
    });
    expect(r.clashes.map((b) => b.serviceName).sort()).toEqual([
      "Bleach + tone",
      "Fringe trim",
    ]);
  });

  it("extra hours never warn", async () => {
    const r = await addTimeOff(db, seiId, NOW, {
      kind: "extra",
      start: wallToUtc("2027-03-04", "10:00"),
      end: wallToUtc("2027-03-04", "12:00"),
      note: null,
    });
    expect(r.clashes).toEqual([]);
  });

  it("removes only the stylist's own entry", async () => {
    const [entry] = await listTimeOff(db, seiId, NOW);
    expect(
      await removeTimeOff(db, "00000000-0000-0000-0000-000000000000", entry.id),
    ).toBe(false);
    expect(await removeTimeOff(db, seiId, entry.id)).toBe(true);
    expect(await listTimeOff(db, seiId, NOW)).toEqual([]);
  });

  it("past entries are not listed", async () => {
    expect(
      await listTimeOff(
        db,
        seiId,
        wallToUtc(addDays("2027-03-01", 60), "00:00"),
      ),
    ).toEqual([]);
  });
});

describe("home (S1)", () => {
  it("sums up services, hours, next time off and bounced emails", async () => {
    await db
      .update(s.booking)
      .set({ emailBouncedAt: NOW })
      .where(eq(s.booking.serviceId, seeded.services.cut.id));
    const home = await getHome(db, seiId, NOW);
    expect(home.serviceCount).toBe(3);
    expect(home.weekdays).toEqual([2, 3, 4, 5, 6]);
    expect(home.nextTimeOff?.note).toBe("Holiday");
    expect(home.bounced).toHaveLength(1);
    expect(home.bounced[0]).toMatchObject({ clientName: "Mia" });
  });

  it("sets the accent", async () => {
    await setAccent(db, seiId, "mint");
    expect(
      (await db.select().from(s.stylist).where(eq(s.stylist.id, seiId)))[0]
        .accent,
    ).toBe("mint");
  });
});
