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

/** App-owned calendar interface. Spec: architecture/integrations.md. */
export interface CalendarPort {
  /** Busy intervals from the stylist's own calendar (app events excluded). */
  getBusy(stylistId: string, from: Date, to: Date): Promise<Interval[]>;
  /** Creates or updates the booking's event. Returns the event id. */
  upsertEvent(booking: CalendarBooking): Promise<string>;
  deleteEvent(booking: CalendarBooking): Promise<void>;
}
