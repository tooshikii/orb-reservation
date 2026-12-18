import { type BookingRules, bookingRules } from "@/config/booking-rules";

import { HOUR_MS } from "../time";

/** `min(created + PENDING_HOLD_HOURS, start - PENDING_MIN_LEAD_HOURS)`. OPEN OQ-15. */
export function pendingExpiresAt(
  createdAt: Date,
  startsAt: Date,
  rules: Pick<
    BookingRules,
    "PENDING_HOLD_HOURS" | "PENDING_MIN_LEAD_HOURS"
  > = bookingRules,
): Date {
  return new Date(
    Math.min(
      createdAt.getTime() + rules.PENDING_HOLD_HOURS * HOUR_MS,
      startsAt.getTime() - rules.PENDING_MIN_LEAD_HOURS * HOUR_MS,
    ),
  );
}
