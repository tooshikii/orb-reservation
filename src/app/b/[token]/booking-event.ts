import type { CalendarEvent } from "@/lib/calendar-links";
import { managePath } from "@/lib/links";
import { t } from "@/messages/en";

export const appUrl = () => process.env.APP_URL ?? "http://localhost:3000";

type View = {
  booking: {
    id: string;
    serviceName: string;
    startsAt: Date;
    endsAt: Date;
    manageToken: string;
  };
  stylist: { displayName: string };
  salon: { address: string };
};

/** The client's own calendar entry for a booking. */
export function bookingEvent(v: View, now: Date): CalendarEvent {
  return {
    uid: v.booking.id,
    title: t.myBooking.withStylist(
      v.booking.serviceName,
      v.stylist.displayName,
    ),
    start: v.booking.startsAt,
    end: v.booking.endsAt,
    location: v.salon.address,
    description: `${t.booked.linkLabel}: ${appUrl()}${managePath(v.booking.manageToken)}`,
    now,
  };
}
