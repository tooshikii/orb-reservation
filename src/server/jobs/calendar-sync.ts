/**
 * `calendar-sync` job (integrations.md "Timed jobs"): retries `gcal_sync` pending/failed and
 * re-creates app events deleted in the stylist's calendar. Idempotent.
 */
import { and, eq, gt, inArray, max, ne } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { CalendarNotConnectedError, type CalendarPort } from "@/ports/calendar";
import { syncBooking } from "../calendar/sync";

type Deps = { db: Db; calendar: CalendarPort; now: Date };

/** Most bookings retried per run; the rest wait for the next run. */
const BATCH = 200;

export async function runCalendarSync(deps: Deps) {
  const { db } = deps;
  const usable = ne(s.stylist.calendarStatus, "needs_reconnect");

  const due = await db
    .select({ id: s.booking.id })
    .from(s.booking)
    .innerJoin(s.stylist, eq(s.stylist.id, s.booking.stylistId))
    .where(and(inArray(s.booking.gcalSync, ["pending", "failed"]), usable))
    .orderBy(s.booking.updatedAt)
    .limit(BATCH);

  let synced = 0;
  let failed = 0;
  for (const { id } of due) {
    const outcome = await syncBooking(deps, id);
    if (outcome === "ok") synced++;
    if (outcome === "failed") failed++;
  }

  const recreated = await recreateMissing(deps, usable);
  return { synced, failed, recreated };
}

/** Upcoming synced bookings whose event is gone from the calendar get written again. */
async function recreateMissing(
  { db, calendar, now }: Deps,
  usable: ReturnType<typeof ne>,
) {
  const upcoming = and(
    eq(s.booking.gcalSync, "ok"),
    ne(s.booking.status, "cancelled"),
    gt(s.booking.endsAt, now),
  );
  const stylists = await db
    .select({ id: s.booking.stylistId, until: max(s.booking.endsAt) })
    .from(s.booking)
    .innerJoin(s.stylist, eq(s.stylist.id, s.booking.stylistId))
    .where(and(upcoming, usable))
    .groupBy(s.booking.stylistId);

  let recreated = 0;
  for (const st of stylists) {
    if (!st.until) continue;
    let inCalendar: Set<string>;
    try {
      inCalendar = new Set(await calendar.listBookingIds(st.id, now, st.until));
    } catch (err) {
      if (!(err instanceof CalendarNotConnectedError))
        console.error(`calendar list failed for stylist ${st.id}`, err);
      continue;
    }
    const rows = await db
      .select({ id: s.booking.id })
      .from(s.booking)
      .where(and(upcoming, eq(s.booking.stylistId, st.id)));
    for (const { id } of rows) {
      if (inCalendar.has(id)) continue;
      await db
        .update(s.booking)
        .set({ gcalSync: "pending" })
        .where(eq(s.booking.id, id));
      if ((await syncBooking({ db, calendar }, id)) === "ok") recreated++;
    }
  }
  return recreated;
}
