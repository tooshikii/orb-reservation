/**
 * Writes a booking's state to the stylist's calendar. Spec: integrations.md "Google Calendar".
 * The booking is already saved; this only sets `gcal_sync` and `gcal_event_id`.
 */
import { type AnyColumn, and, eq, type SQL, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { appUrl } from "@/lib/app-url";
import { managePath } from "@/lib/links";
import {
  type CalendarBooking,
  CalendarNotConnectedError,
  type CalendarPort,
} from "@/ports/calendar";

export type SyncDeps = { db: Db; calendar: CalendarPort };
/** `stale`: the booking changed while syncing; it stays pending for the next run. */
export type SyncOutcome = "ok" | "failed" | "skipped" | "stale" | "missing";

async function load(db: Db, bookingId: string) {
  const [r] = await db
    .select({ booking: s.booking, client: s.client })
    .from(s.booking)
    .innerJoin(s.client, eq(s.client.id, s.booking.clientId))
    .where(eq(s.booking.id, bookingId));
  return r;
}

/**
 * Event fields: `{service} · {client}`; note, contact and manage link in the description.
 * Keeps a length the stylist set in Google while the app time is unchanged (ADR 0004).
 */
export function toCalendarBooking(
  b: typeof s.booking.$inferSelect,
  c: typeof s.client.$inferSelect,
): CalendarBooking {
  const description = [
    b.note && `Note: ${b.note}`,
    c.instagramHandle && `Instagram: @${c.instagramHandle}`,
    c.email && `Email: ${c.email}`,
    `Booking: ${appUrl()}${managePath(b.manageToken)}`,
  ]
    .filter(Boolean)
    .join("\n");
  return {
    id: b.id,
    stylistId: b.stylistId,
    title: `${b.serviceName} · ${c.name}`,
    startsAt: b.startsAt,
    endsAt:
      b.calendarStartsAt && b.calendarEndsAt
        ? new Date(
            b.startsAt.getTime() +
              (b.calendarEndsAt.getTime() - b.calendarStartsAt.getTime()),
          )
        : b.endsAt,
    description,
    pending: b.status === "pending",
    gcalEventId: b.gcalEventId,
  };
}

/** Creates, moves or deletes the booking's event. Never throws for calendar errors. */
export async function syncBooking(
  { db, calendar }: SyncDeps,
  bookingId: string,
): Promise<SyncOutcome> {
  const r = await load(db, bookingId);
  if (!r) return "missing";
  const { booking } = r;
  const cb = toCalendarBooking(booking, r.client);

  let eventId: string | null = booking.gcalEventId;
  try {
    if (booking.status === "cancelled") await calendar.deleteEvent(cb);
    else eventId = await calendar.upsertEvent(cb);
  } catch (err) {
    if (err instanceof CalendarNotConnectedError) return "skipped";
    console.error(`calendar sync failed for booking ${bookingId}`, err);
    await db
      .update(s.booking)
      .set({ gcalSync: "failed" })
      .where(
        and(eq(s.booking.id, bookingId), unchangedSince(booking.updatedAt)),
      );
    return "failed";
  }

  // Keep the event id even if the booking moved on, so a later cancel can find the event.
  // The event now sits at the app time: store it, so a start moved in Google shows up next read.
  // Every other column changes only if the booking didn't change meanwhile.
  const unchanged = unchangedSince(booking.updatedAt);
  const ifUnchanged = (value: SQL, column: AnyColumn) =>
    sql`CASE WHEN ${unchanged} THEN ${value} ELSE ${column} END`;
  const at = (d: Date) => sql`${d.toISOString()}::timestamptz`;
  const written =
    booking.status === "cancelled"
      ? {}
      : {
          calendarStartsAt: ifUnchanged(
            at(cb.startsAt),
            s.booking.calendarStartsAt,
          ),
          calendarEndsAt: ifUnchanged(at(cb.endsAt), s.booking.calendarEndsAt),
          calendarMoved: ifUnchanged(sql`false`, s.booking.calendarMoved),
        };
  const [done] = await db
    .update(s.booking)
    .set({
      ...written,
      gcalEventId: eventId,
      gcalSync: ifUnchanged(sql`'ok'::gcal_sync`, s.booking.gcalSync),
    })
    .where(eq(s.booking.id, bookingId))
    .returning({ gcalSync: s.booking.gcalSync });
  return done?.gcalSync === "ok" ? "ok" : "stale";
}

/** `updated_at` still matches what we read (ms precision, as JS dates have). */
function unchangedSince(updatedAt: Date) {
  return sql`date_trunc('milliseconds', ${s.booking.updatedAt}) = ${updatedAt.toISOString()}::timestamptz`;
}
