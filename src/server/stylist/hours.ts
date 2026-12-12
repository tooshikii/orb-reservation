/** S4 working hours. Saving never moves bookings; it lists the ones now outside working time. */
import { and, asc, eq, gt } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { outsideWorkingTime } from "@/domain/availability/availability";
import { addDays, dateIn, isoWeekday } from "@/domain/time";
import type { HoursInput } from "./schemas";
import { refreshStatus } from "./status";
import { upcomingBookings } from "./upcoming";

export function getHours(db: Db, stylistId: string) {
  return db
    .select()
    .from(s.workingHours)
    .where(eq(s.workingHours.stylistId, stylistId))
    .orderBy(asc(s.workingHours.weekday), asc(s.workingHours.startTime));
}

/** Monday of the Berlin week `now` falls in. */
export const mondayOf = (now: Date) => {
  const d = dateIn(now);
  return addDays(d, 1 - isoWeekday(d));
};

export async function saveHours(
  { db, now }: { db: Db; now: Date },
  stylistId: string,
  input: HoursInput,
) {
  const anchor = addDays(mondayOf(now), input.startsWeek === "next" ? 7 : 0);
  await db.transaction(async (tx) => {
    await tx
      .delete(s.workingHours)
      .where(eq(s.workingHours.stylistId, stylistId));
    if (input.ranges.length)
      await tx.insert(s.workingHours).values(
        input.ranges.map((r) => ({
          stylistId,
          weekday: r.weekday,
          startTime: r.startTime,
          endTime: r.endTime,
          everyOtherWeek: r.everyOtherWeek,
          anchorDate: r.everyOtherWeek ? anchor : null,
        })),
      );
    await refreshStatus(tx, stylistId);
  });
  return { outside: await bookingsOutside(db, stylistId, now) };
}

/** Upcoming bookings with any part outside working time. */
export async function bookingsOutside(db: Db, stylistId: string, now: Date) {
  const [bookings, workingHours, timeOff, [salon]] = await Promise.all([
    upcomingBookings(db, stylistId, now),
    getHours(db, stylistId),
    db
      .select()
      .from(s.timeOff)
      .where(
        and(eq(s.timeOff.stylistId, stylistId), gt(s.timeOff.endsAt, now)),
      ),
    db.select({ closedDates: s.salon.closedDates }).from(s.salon).limit(1),
  ]);
  const ids = outsideWorkingTime(
    {
      workingHours,
      timeOff: timeOff.map((t) => ({
        kind: t.kind,
        start: t.startsAt,
        end: t.endsAt,
      })),
      closedDates: salon?.closedDates ?? [],
    },
    bookings,
  );
  return bookings.filter((b) => ids.includes(b.id));
}
