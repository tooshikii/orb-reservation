/**
 * Seed data for local, preview and staging runs. Spec: architecture/testing.md (Seed data).
 * Wipes app tables first. Placeholder prices, address and handles: OPEN OQ-07.
 * CLI: `pnpm db:seed` (src/db/seed-cli.ts).
 */
import { sql } from "drizzle-orm";
import { busyParts, endOf } from "@/domain/availability/busy-parts";
import { newManageCode } from "@/domain/booking/manage-code";
import { addDays, dateIn, isoWeekday, wallToUtc } from "@/domain/time";
import type { Db } from "./client";
import * as s from "./schema";
import { type SeedMode, seedEmails } from "./seed-options";

const PRIVACY_NOTICE_VERSION = "2026-12-placeholder";

/** Next date after `from` (exclusive) that falls on an ISO weekday. */
function nextWeekday(from: string, weekday: number): string {
  let d = addDays(from, 1);
  while (isoWeekday(d) !== weekday) d = addDays(d, 1);
  return d;
}

/** The seeded week off: from the Monday three weeks out, 7 days. */
export function seedWeekOff(today: string) {
  const start = addDays(nextWeekday(today, 1), 14);
  return { start, end: addDays(start, 7) };
}

/** Days the demo bookings land on: the next Wednesday after tomorrow, and the Thursday after it. */
export function seedBookingDays(today: string) {
  const wed = nextWeekday(addDays(today, 1), 3);
  return { wed, thu: addDays(wed, 1) };
}

export type SeedOptions = {
  now?: Date;
  /** `staging` seeds only salon, users, Sei, services and hours: nothing the calendar or reminder jobs would act on. */
  mode?: SeedMode;
  adminEmail?: string;
  stylistEmail?: string;
};

export async function seed(
  db: Db,
  { now = new Date(), mode = "demo", ...emails }: SeedOptions = {},
) {
  const email = seedEmails(emails);
  await db.execute(
    sql`TRUNCATE "user", salon, client, manage_miss RESTART IDENTITY CASCADE`,
  );

  await db.insert(s.salon).values({
    address: "[Musterstraße 1, 10999 Berlin]",
    directions: "[Ring ORB+, 2nd floor, back building]",
  });

  const [admin, seiUser] = await db
    .insert(s.user)
    .values([
      {
        name: "ORB Admin",
        email: email.admin,
        role: "admin",
        emailVerified: true,
      },
      {
        name: "Sei",
        email: email.stylist,
        role: "stylist",
        emailVerified: true,
      },
    ])
    .returning();

  const [sei] = await db
    .insert(s.stylist)
    .values({
      userId: seiUser.id,
      slug: "sei",
      displayName: "Sei",
      instagramHandle: "[sei.hair]",
      accent: "ice",
      status: "live",
    })
    .returning();

  const [trim, cut, bleach] = await db
    .insert(s.service)
    .values([
      {
        stylistId: sei.id,
        name: "Fringe trim",
        priceCents: 1500,
        durationMin: 20,
        sortOrder: 1,
      },
      {
        stylistId: sei.id,
        name: "Cut",
        priceCents: 6000,
        durationMin: 60,
        sortOrder: 2,
      },
      {
        stylistId: sei.id,
        name: "Bleach + tone",
        priceCents: 18000,
        priceFrom: true,
        durationMin: 180,
        longService: true,
        openingMin: 60,
        sortOrder: 3,
      },
    ])
    .returning();

  await db.insert(s.workingHours).values(
    [2, 3, 4, 5, 6].map((weekday) => ({
      stylistId: sei.id,
      weekday,
      startTime: "10:00",
      endTime: "19:00",
    })),
  );

  const result = { admin, sei, services: { trim, cut, bleach } };
  if (mode === "staging") return result;

  // One week off, starting the Monday three weeks out.
  const today = dateIn(now);
  const off = seedWeekOff(today);
  await db.insert(s.timeOff).values({
    stylistId: sei.id,
    kind: "off",
    startsAt: wallToUtc(off.start, "00:00"),
    endsAt: wallToUtc(off.end, "00:00"),
    note: "Holiday",
  });

  const [withEmail, handleOnly] = await db
    .insert(s.client)
    .values([
      { name: "Mia", email: "mia@example.com" },
      { name: "Jo", instagramHandle: "jo.berlin" },
    ])
    .returning();

  const { wed, thu } = seedBookingDays(today);
  const bookings = [
    {
      service: cut,
      client: withEmail,
      date: wed,
      time: "11:00",
      reminder: true,
    },
    {
      service: bleach,
      client: handleOnly,
      date: thu,
      time: "10:00",
      reminder: false,
    },
    // Fits inside the bleach processing gap (11:00–11:45).
    {
      service: trim,
      client: withEmail,
      date: thu,
      time: "11:00",
      reminder: false,
    },
  ];

  for (const b of bookings) {
    const startsAt = wallToUtc(b.date, b.time);
    const parts = busyParts(startsAt, b.service);
    await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(s.booking)
        .values({
          stylistId: sei.id,
          serviceId: b.service.id,
          clientId: b.client.id,
          serviceName: b.service.name,
          priceCents: b.service.priceCents,
          priceFrom: b.service.priceFrom,
          startsAt,
          endsAt: endOf(parts),
          status: "confirmed",
          source: "online",
          contact: b.client.email ? "email" : "instagram",
          reminder: b.reminder,
          manageToken: newManageCode(),
          privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
        })
        .returning();
      await tx.insert(s.bookingBlock).values(
        parts.map(({ kind, ...during }) => ({
          bookingId: row.id,
          stylistId: sei.id,
          during,
          kind,
        })),
      );
      await tx
        .update(s.client)
        .set({ lastBookingAt: startsAt })
        .where(sql`${s.client.id} = ${b.client.id}`);
    });
  }

  return result;
}
