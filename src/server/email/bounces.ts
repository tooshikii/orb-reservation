/**
 * Bounced email (integrations.md "Email"): flags the client's upcoming bookings so S1 can show
 * them and the stylist can DM the client. Matched by address: every email to it will bounce.
 */
import { and, gt, inArray, isNull, ne, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import type { BounceEvent } from "@/ports/email";

/** Returns how many bookings were flagged. Repeat events change nothing. */
export async function flagBounce(
  { db, now }: { db: Db; now: Date },
  event: BounceEvent,
): Promise<number> {
  const to = event.to.map((a) => a.toLowerCase());
  if (to.length === 0) return 0;
  const clients = db
    .select({ id: s.client.id })
    .from(s.client)
    .where(inArray(sql`lower(${s.client.email})`, to));
  const flagged = await db
    .update(s.booking)
    .set({ emailBouncedAt: event.at })
    .where(
      and(
        inArray(s.booking.clientId, clients),
        isNull(s.booking.emailBouncedAt),
        ne(s.booking.status, "cancelled"),
        gt(s.booking.endsAt, now),
      ),
    )
    .returning({ id: s.booking.id });
  return flagged.length;
}
