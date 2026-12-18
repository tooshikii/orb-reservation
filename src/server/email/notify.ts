/**
 * Sends the emails a booking change calls for: client (if email) and stylist notice.
 * The booking is already saved; a failed send is logged, never thrown.
 */
import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import type { EmailMessage, EmailPort } from "@/ports/email";
import { clientMessages, messageType } from "../messages/client-messages";
import {
  type BookingChange,
  type BookingView,
  clientKindFor,
  emailCtx,
  stylistNotice,
} from "./compose";

export type EmailDeps = { db: Db; email: EmailPort; now: Date };
export type SendOutcome = "sent" | "none" | "failed";

/** Booking with stylist, client, salon and the stylist's sign-in email. */
export async function loadBookingView(
  db: Db,
  bookingId: string,
): Promise<BookingView | null> {
  const [row] = await db
    .select({
      booking: s.booking,
      stylist: s.stylist,
      client: s.client,
      stylistEmail: s.user.email,
    })
    .from(s.booking)
    .innerJoin(s.stylist, eq(s.stylist.id, s.booking.stylistId))
    .innerJoin(s.client, eq(s.client.id, s.booking.clientId))
    .innerJoin(s.user, eq(s.user.id, s.stylist.userId))
    .where(eq(s.booking.id, bookingId));
  if (!row) return null;
  const [salon] = await db
    .select({ address: s.salon.address, directions: s.salon.directions })
    .from(s.salon)
    .limit(1);
  return { ...row, salon: salon ?? { address: "", directions: "" } };
}

/** Sends one message; logs and returns `failed` on error. */
export async function trySend(
  email: EmailPort,
  msg: EmailMessage | null,
): Promise<SendOutcome> {
  if (!msg) return "none";
  try {
    await email.send(msg);
    return "sent";
  } catch (err) {
    console.error(`email ${msg.idempotencyKey} failed`, err);
    return "failed";
  }
}

export async function sendBookingEmails(
  { db, email, now }: EmailDeps,
  bookingId: string,
  change: BookingChange,
) {
  const view = await loadBookingView(db, bookingId);
  if (!view) return { client: "none", stylist: "none" } as const;
  const ctx = emailCtx(now);
  const [client, stylist] = await Promise.all([
    clientMessages(email, now).notify(
      view,
      messageType(clientKindFor(view, change)),
    ),
    trySend(
      email,
      change.by === "stylist" ? null : stylistNotice(view, change, ctx),
    ),
  ]);
  return { client, stylist };
}
