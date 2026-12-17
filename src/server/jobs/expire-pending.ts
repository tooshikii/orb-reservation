/**
 * `expire-pending` job (integrations.md "Timed jobs", OPEN OQ-15): cancels pending bookings past
 * `pending_expires_at` (reason `expired`), frees their time, removes the event, tells the client. Idempotent.
 */
import { and, eq, lte } from "drizzle-orm";
import * as s from "@/db/schema";
import type { CalendarPort } from "@/ports/calendar";
import { endPending } from "../booking/stylist-bookings";
import { syncBooking } from "../calendar/sync";
import { type EmailDeps, sendBookingEmails } from "../email/notify";

const BATCH = 200;

export async function runExpirePending(
  deps: EmailDeps & { calendar: CalendarPort },
) {
  const { db, now } = deps;
  const due = await db
    .select({ id: s.booking.id })
    .from(s.booking)
    .where(
      and(
        eq(s.booking.status, "pending"),
        lte(s.booking.pendingExpiresAt, now),
      ),
    )
    .orderBy(s.booking.pendingExpiresAt)
    .limit(BATCH);

  let expired = 0;
  for (const { id } of due) {
    // A booking accepted meanwhile is skipped (endPending checks the status).
    if (!(await endPending(db, id, "expired"))) continue;
    expired++;
    await syncBooking(deps, id);
    await sendBookingEmails(deps, id, { type: "expired" });
  }
  return { expired };
}
