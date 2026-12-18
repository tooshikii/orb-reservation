/**
 * `calendar-sync` job (integrations.md "Timed jobs", ADR 0004): retries `gcal_sync` pending/failed,
 * re-creates app events deleted in the stylist's calendar, and stores each event's Google times
 * (length changes; a moved start sets `calendar_moved`). Idempotent.
 */
import { and, eq, gt, inArray, max, ne, sql } from "drizzle-orm";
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

  const { recreated, moved, resized } = await reconcile(deps, usable);
  return { synced, failed, recreated, moved, resized };
}

/**
 * Upcoming synced bookings against their events: a missing event is written again; Google times are
 * stored. An end-only change is a length change (stored, nothing else); a start change flags `calendar_moved`.
 */
async function reconcile(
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
  let moved = 0;
  let resized = 0;
  for (const st of stylists) {
    if (!st.until) continue;
    let inCalendar: Map<string, { start: Date; end: Date }>;
    try {
      const events = await calendar.listAppEvents(st.id, now, st.until);
      inCalendar = new Map(events.map((e) => [e.bookingId, e]));
    } catch (err) {
      if (!(err instanceof CalendarNotConnectedError))
        console.error(`calendar list failed for stylist ${st.id}`, err);
      continue;
    }
    const rows = await db
      .select({
        id: s.booking.id,
        startsAt: s.booking.startsAt,
        calendarStartsAt: s.booking.calendarStartsAt,
        calendarEndsAt: s.booking.calendarEndsAt,
        calendarMoved: s.booking.calendarMoved,
      })
      .from(s.booking)
      .where(and(upcoming, eq(s.booking.stylistId, st.id)));
    for (const b of rows) {
      const ev = inCalendar.get(b.id);
      if (!ev) {
        await db
          .update(s.booking)
          .set({ gcalSync: "pending" })
          .where(eq(s.booking.id, b.id));
        if ((await syncBooking({ db, calendar }, b.id)) === "ok") recreated++;
        continue;
      }
      const isMoved = ev.start.getTime() !== b.startsAt.getTime();
      const same =
        b.calendarStartsAt?.getTime() === ev.start.getTime() &&
        b.calendarEndsAt?.getTime() === ev.end.getTime() &&
        b.calendarMoved === isMoved;
      if (same) continue;
      if (isMoved && !b.calendarMoved) moved++;
      else if (b.calendarEndsAt?.getTime() !== ev.end.getTime()) resized++;
      await db
        .update(s.booking)
        .set({
          calendarStartsAt: ev.start,
          calendarEndsAt: ev.end,
          calendarMoved: isMoved,
          // Not a booking change: keep updated_at (email versions, sync race guard).
          updatedAt: sql`${s.booking.updatedAt}`,
        })
        .where(eq(s.booking.id, b.id));
    }
  }
  return { recreated, moved, resized };
}
