import { after } from "next/server";
import type { BookingChange } from "./compose";
import { type EmailDeps, sendBookingEmails } from "./notify";

/** Sends the booking's emails after the response is sent. */
export function emailLater(
  deps: EmailDeps,
  bookingId: string,
  change: BookingChange,
) {
  after(() => sendBookingEmails(deps, bookingId, change));
}
