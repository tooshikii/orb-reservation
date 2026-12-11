/**
 * `reminders` job (integrations.md "Timed jobs", story C-06): emails confirmed bookings with the
 * reminder ticked and a client email, `REMINDER_HOURS_BEFORE` before the start. Sets `reminder_sent_at`.
 * Idempotent: a booking is claimed before sending; a failed send releases it for the next run.
 */
import { and, eq, gt, isNotNull, isNull, lte } from "drizzle-orm";
import { bookingRules } from "@/config/booking-rules";
import * as s from "@/db/schema";
import { appUrl } from "@/lib/booking-event";
import { clientEmail } from "../email/compose";
import { type EmailDeps, loadBookingView, trySend } from "../email/notify";

/** Most reminders per run; the rest wait for the next run. */
const BATCH = 200;

export async function runReminders({ db, email, now }: EmailDeps) {
  const until = new Date(
    now.getTime() + bookingRules.REMINDER_HOURS_BEFORE * 3_600_000,
  );
  const due = await db
    .select({ id: s.booking.id, startsAt: s.booking.startsAt })
    .from(s.booking)
    .innerJoin(s.client, eq(s.client.id, s.booking.clientId))
    .where(
      and(
        eq(s.booking.reminder, true),
        isNull(s.booking.reminderSentAt),
        eq(s.booking.status, "confirmed"),
        gt(s.booking.startsAt, now),
        lte(s.booking.startsAt, until),
        isNotNull(s.client.email),
      ),
    )
    .orderBy(s.booking.startsAt)
    .limit(BATCH);

  let sent = 0;
  let failed = 0;
  for (const { id, startsAt } of due) {
    const [claimed] = await db
      .update(s.booking)
      .set({ reminderSentAt: now })
      .where(
        and(
          eq(s.booking.id, id),
          isNull(s.booking.reminderSentAt),
          eq(s.booking.startsAt, startsAt),
          eq(s.booking.status, "confirmed"),
        ),
      )
      .returning({ id: s.booking.id });
    if (!claimed) continue;

    const view = await loadBookingView(db, id);
    const outcome = await trySend(
      email,
      view && clientEmail(view, "reminder", { appUrl: appUrl(), now }),
    );
    if (outcome === "sent") sent++;
    if (outcome === "failed") {
      failed++;
      await db
        .update(s.booking)
        .set({ reminderSentAt: null })
        .where(eq(s.booking.id, id));
    }
  }
  return { sent, failed };
}
