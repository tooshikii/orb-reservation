import { and, asc, eq, gt, inArray, lt, ne } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import type { Interval } from "@/domain/availability/types";

export type UpcomingBooking = Awaited<
  ReturnType<typeof upcomingBookings>
>[number];

/** Not-cancelled bookings that end after `now`, with their blocks. With `within`, only those whose busy blocks overlap it. */
export async function upcomingBookings(
  db: Db,
  stylistId: string,
  now: Date,
  within?: Interval,
) {
  const rows = await db
    .select({
      id: s.booking.id,
      serviceName: s.booking.serviceName,
      startsAt: s.booking.startsAt,
      endsAt: s.booking.endsAt,
      manageToken: s.booking.manageToken,
      clientName: s.client.name,
    })
    .from(s.booking)
    .innerJoin(s.client, eq(s.client.id, s.booking.clientId))
    .where(
      and(
        eq(s.booking.stylistId, stylistId),
        ne(s.booking.status, "cancelled"),
        gt(s.booking.endsAt, within && within.start > now ? within.start : now),
        within ? lt(s.booking.startsAt, within.end) : undefined,
      ),
    )
    .orderBy(asc(s.booking.startsAt));
  if (rows.length === 0) return [];
  const blocks = await db
    .select({
      bookingId: s.bookingBlock.bookingId,
      during: s.bookingBlock.during,
    })
    .from(s.bookingBlock)
    .where(
      inArray(
        s.bookingBlock.bookingId,
        rows.map((r) => r.id),
      ),
    );
  return rows
    .map((r) => ({
      ...r,
      blocks: blocks.filter((b) => b.bookingId === r.id).map((b) => b.during),
    }))
    .filter(
      (r) =>
        !within ||
        r.blocks.some((b) => b.start < within.end && b.end > within.start),
    );
}
