import { and, eq, ne } from "drizzle-orm";
import * as s from "@/db/schema";
import { appUrl } from "@/lib/booking-event";
import { reconnectEmail } from "../email/compose";
import { type EmailDeps, trySend } from "../email/notify";

/** Google refused access: set `needs_reconnect`; email the stylist only on the first refusal. */
export async function markNeedsReconnect(
  { db, email, now }: EmailDeps,
  stylistId: string,
) {
  const [changed] = await db
    .update(s.stylist)
    .set({ calendarStatus: "needs_reconnect" })
    .where(
      and(
        eq(s.stylist.id, stylistId),
        ne(s.stylist.calendarStatus, "needs_reconnect"),
      ),
    )
    .returning({
      displayName: s.stylist.displayName,
      userId: s.stylist.userId,
    });
  if (!changed) return "none" as const;
  const [user] = await db
    .select({ email: s.user.email })
    .from(s.user)
    .where(eq(s.user.id, changed.userId));
  if (!user) return "none" as const;
  return trySend(
    email,
    reconnectEmail(
      { id: stylistId, displayName: changed.displayName },
      user.email,
      { appUrl: appUrl(), now },
    ),
  );
}
