import { bookingEvent } from "@/lib/booking-event";
import { icsEvent } from "@/lib/calendar-links";
import { getBookingByToken } from "@/server/booking/bookings";
import { getDeps } from "@/server/deps";

/** `.ics` download for "Apple / other" on C4. */
export async function GET(_req: Request, ctx: RouteContext<"/b/[token]/ics">) {
  const { token } = await ctx.params;
  const deps = await getDeps();
  const view = await getBookingByToken(deps, token);
  if (!view || view.booking.status === "cancelled")
    return new Response("Not found", { status: 404 });
  return new Response(icsEvent(bookingEvent(view, deps.now)), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'attachment; filename="orb-booking.ics"',
      "cache-control": "no-store",
    },
  });
}
