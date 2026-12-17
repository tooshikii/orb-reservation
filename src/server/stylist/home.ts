/** S1 stylist home: what the settings rows and flags show. */
import { and, asc, count, eq, gt, isNotNull, ne } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { getHours } from "./hours";
import type { accentSchema } from "./schemas";
import { listTimeOff } from "./time-off";

const line = {
  id: s.booking.id,
  serviceName: s.booking.serviceName,
  startsAt: s.booking.startsAt,
  manageToken: s.booking.manageToken,
  clientName: s.client.name,
  clientEmail: s.client.email,
  clientHandle: s.client.instagramHandle,
};

export async function getHome(db: Db, stylistId: string, now: Date) {
  const own = (...where: Parameters<typeof and>) =>
    db
      .select({
        ...line,
        pendingExpiresAt: s.booking.pendingExpiresAt,
        calendarStartsAt: s.booking.calendarStartsAt,
      })
      .from(s.booking)
      .innerJoin(s.client, eq(s.client.id, s.booking.clientId))
      .where(
        and(
          eq(s.booking.stylistId, stylistId),
          gt(s.booking.startsAt, now),
          ...where,
        ),
      )
      .orderBy(asc(s.booking.startsAt));
  const [[services], hours, timeOff, bounced, waiting, moved] =
    await Promise.all([
      db
        .select({ n: count() })
        .from(s.service)
        .where(
          and(eq(s.service.stylistId, stylistId), eq(s.service.hidden, false)),
        ),
      getHours(db, stylistId),
      listTimeOff(db, stylistId, now),
      db
        .select({
          id: s.booking.id,
          serviceName: s.booking.serviceName,
          startsAt: s.booking.startsAt,
          manageToken: s.booking.manageToken,
          clientName: s.client.name,
          clientEmail: s.client.email,
          clientHandle: s.client.instagramHandle,
        })
        .from(s.booking)
        .innerJoin(s.client, eq(s.client.id, s.booking.clientId))
        .where(
          and(
            eq(s.booking.stylistId, stylistId),
            isNotNull(s.booking.emailBouncedAt),
            ne(s.booking.status, "cancelled"),
            gt(s.booking.startsAt, now),
          ),
        )
        .orderBy(asc(s.booking.startsAt)),
      // "Waiting for you": bookings that need the stylist's OK.
      own(eq(s.booking.status, "pending")),
      // "Moved in Google" (OPEN OQ-03 default): the booking keeps its app time.
      own(eq(s.booking.calendarMoved, true), ne(s.booking.status, "cancelled")),
    ]);
  return {
    serviceCount: services.n,
    weekdays: [...new Set(hours.map((h) => h.weekday))],
    nextTimeOff: timeOff.find((x) => x.kind === "off") ?? null,
    bounced,
    waiting,
    moved,
  };
}

export async function setAccent(
  db: Db,
  stylistId: string,
  accent: (typeof accentSchema)["options"][number],
) {
  await db.update(s.stylist).set({ accent }).where(eq(s.stylist.id, stylistId));
}
