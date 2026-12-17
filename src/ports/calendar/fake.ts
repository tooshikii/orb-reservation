import { overlaps } from "@/domain/availability/availability";
import type { Interval } from "@/domain/availability/types";
import type {
  AppEvent,
  BusyEvent,
  CalendarBooking,
  CalendarPort,
} from "./port";

/** In-memory calendar for local dev and tests. Seed busy time with `addBusy`; resize with `editEvent`. */
export class FakeCalendar implements CalendarPort {
  private busy = new Map<string, Interval[]>();
  readonly events = new Map<string, CalendarBooking>();

  addBusy(stylistId: string, ...intervals: Interval[]) {
    this.busy.set(stylistId, [
      ...(this.busy.get(stylistId) ?? []),
      ...intervals,
    ]);
  }

  /** Stands in for the stylist dragging an event in their calendar. */
  editEvent(eventId: string, times: { startsAt?: Date; endsAt?: Date }) {
    const ev = this.events.get(eventId);
    if (ev) this.events.set(eventId, { ...ev, ...times });
  }

  reset() {
    this.busy.clear();
    this.events.clear();
  }

  async getBusy(
    stylistId: string,
    from: Date,
    to: Date,
    _opts?: { fresh?: boolean },
  ) {
    const range = { start: from, end: to };
    const own: BusyEvent[] = (
      await this.listAppEvents(stylistId, from, to)
    ).map((e) => ({ start: e.start, end: e.end, bookingId: e.bookingId }));
    return [
      ...(this.busy.get(stylistId) ?? []).filter((b) => overlaps(b, range)),
      ...own,
    ];
  }

  async upsertEvent(booking: CalendarBooking) {
    const id = booking.gcalEventId ?? `fake-${booking.id}`;
    this.events.set(id, { ...booking, gcalEventId: id });
    return id;
  }

  async deleteEvent(booking: CalendarBooking) {
    if (booking.gcalEventId) this.events.delete(booking.gcalEventId);
  }

  async listAppEvents(
    stylistId: string,
    from: Date,
    to: Date,
  ): Promise<AppEvent[]> {
    return [...this.events.values()]
      .filter(
        (e) =>
          e.stylistId === stylistId &&
          overlaps(
            { start: e.startsAt, end: e.endsAt },
            { start: from, end: to },
          ),
      )
      .map((e) => ({ bookingId: e.id, start: e.startsAt, end: e.endsAt }));
  }
}
