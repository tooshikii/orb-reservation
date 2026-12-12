/** S5 time off and extra hours. Adding never moves bookings; "off" lists the ones in its range. */
import { and, asc, eq, gt } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import type { TimeOffInput } from "./schemas";
import { upcomingBookings } from "./upcoming";

/** Entries that haven't ended, soonest first. */
export function listTimeOff(db: Db, stylistId: string, now: Date) {
  return db
    .select()
    .from(s.timeOff)
    .where(and(eq(s.timeOff.stylistId, stylistId), gt(s.timeOff.endsAt, now)))
    .orderBy(asc(s.timeOff.startsAt));
}

export async function addTimeOff(
  db: Db,
  stylistId: string,
  now: Date,
  input: TimeOffInput,
) {
  const [entry] = await db
    .insert(s.timeOff)
    .values({
      stylistId,
      kind: input.kind,
      startsAt: input.start,
      endsAt: input.end,
      note: input.note,
    })
    .returning();
  const clashes =
    input.kind === "off"
      ? await upcomingBookings(db, stylistId, now, input)
      : [];
  return { entry, clashes };
}

/** False if the entry isn't this stylist's. */
export async function removeTimeOff(db: Db, stylistId: string, id: string) {
  const gone = await db
    .delete(s.timeOff)
    .where(and(eq(s.timeOff.stylistId, stylistId), eq(s.timeOff.id, id)))
    .returning({ id: s.timeOff.id });
  return gone.length > 0;
}
