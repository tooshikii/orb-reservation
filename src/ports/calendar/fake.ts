import { overlaps } from "@/domain/availability/availability";
import type { Interval } from "@/domain/availability/types";
import type { CalendarBooking, CalendarPort } from "./port";

/** In-memory calendar for local dev and tests. Seed busy time with `addBusy`. */
export class FakeCalendar implements CalendarPort {
  private busy = new Map<string, Interval[]>();
  readonly events = new Map<string, CalendarBooking>();

  addBusy(stylistId: string, ...intervals: Interval[]) {
    this.busy.set(stylistId, [
      ...(this.busy.get(stylistId) ?? []),
      ...intervals,
    ]);
  }

  reset() {
    this.busy.clear();
    this.events.clear();
  }

  async getBusy(stylistId: string, from: Date, to: Date) {
    return (this.busy.get(stylistId) ?? []).filter((b) =>
      overlaps(b, { start: from, end: to }),
    );
  }

  async upsertEvent(booking: CalendarBooking) {
    const id = booking.gcalEventId ?? `fake-${booking.id}`;
    this.events.set(id, { ...booking, gcalEventId: id });
    return id;
  }

  async deleteEvent(booking: CalendarBooking) {
    if (booking.gcalEventId) this.events.delete(booking.gcalEventId);
  }

  async listBookingIds(stylistId: string, from: Date, to: Date) {
    return [...this.events.values()]
      .filter(
        (e) =>
          e.stylistId === stylistId &&
          overlaps(
            { start: e.startsAt, end: e.endsAt },
            { start: from, end: to },
          ),
      )
      .map((e) => e.id);
  }
}
