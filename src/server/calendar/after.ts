import { after } from "next/server";
import { type SyncDeps, syncBooking } from "./sync";

/** Writes the booking's calendar event after the response is sent. The cron job retries failures. */
export function syncCalendarLater(deps: SyncDeps, bookingId: string) {
  after(() => syncBooking(deps, bookingId));
}
