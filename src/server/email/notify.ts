/**
 * Sends the emails a booking event calls for: client (if email) and stylist notice.
 * The booking is already saved; a failed send is logged, never thrown.
 */
import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { appUrl } from "@/lib/booking-event";
import type { EmailMessage, EmailPort } from "@/ports/email";
import {
  type BookingEvent,
  type BookingView,
  clientEmailFor,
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
  event: BookingEvent,
) {
  const view = await loadBookingView(db, bookingId);
  if (!view) return { client: "none", stylist: "none" } as const;
  const ctx = { appUrl: appUrl(), now };
  const [client, stylist] = await Promise.all([
    trySend(email, clientEmailFor(view, event, ctx)),
    trySend(email, stylistNotice(view, event, ctx)),
  ]);
  return { client, stylist };
}
