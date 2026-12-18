import { splitEvent } from "./busy-parts";
import type { Block, Interval, ServiceTiming } from "./types";

/** What the app knows about the booking behind an app event. */
export type EventBooking = Pick<ServiceTiming, "longService" | "openingMin"> & {
  cancelled: boolean;
};

/**
 * Calendar busy events as blocks (ADR 0004). Other events are hard. App events split hard/soft
 * from their calendar start and keep `bookingId`; a cancelled or excluded booking's event is left
 * out; an unknown one is hard.
 */
export function calendarBlocks(
  events: (Interval & { bookingId?: string })[],
  bookings: ReadonlyMap<string, EventBooking>,
  excludeBookingId?: string,
): Block[] {
  return events.flatMap((e): Block[] => {
    const hard: Block = { start: e.start, end: e.end, kind: "hard" };
    if (!e.bookingId) return [hard];
    if (e.bookingId === excludeBookingId) return [];
    const b = bookings.get(e.bookingId);
    if (!b) return [hard];
    if (b.cancelled) return [];
    const bookingId = e.bookingId;
    return splitEvent(e.start, e.end, b).map((p) => ({ ...p, bookingId }));
  });
}
