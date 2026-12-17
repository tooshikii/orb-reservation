import type { Interval } from "@/domain/availability/types";

/** What the calendar adapter needs to write an event. */
export type CalendarBooking = {
  id: string;
  stylistId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  description: string;
  pending: boolean;
  gcalEventId: string | null;
};

/** A busy event. `bookingId` marks the app's own events (`orbBookingId`); the server splits those hard/soft. */
export type BusyEvent = Interval & { bookingId?: string };

/** An app event at its calendar times. */
export type AppEvent = Interval & { bookingId: string };

/** App-owned calendar interface. Spec: architecture/integrations.md, ADR 0004. */
export interface CalendarPort {
  /**
   * Busy events in the stylist's calendar, app events included at their calendar times.
   * Leaves out free (transparent), cancelled and declined events. `fresh` skips the cache.
   */
  getBusy(
    stylistId: string,
    from: Date,
    to: Date,
    opts?: { fresh?: boolean },
  ): Promise<BusyEvent[]>;
  /** Creates or updates the booking's event. Returns the event id. */
  upsertEvent(booking: CalendarBooking): Promise<string>;
  /** Deletes the booking's event. Already gone is fine. */
  deleteEvent(booking: CalendarBooking): Promise<void>;
  /** Live app events overlapping the range. Finds events deleted, moved or resized in the calendar. */
  listAppEvents(stylistId: string, from: Date, to: Date): Promise<AppEvent[]>;
}
