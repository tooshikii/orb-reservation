/** Salon-wide trial rules. Spec: architecture/overview.md (Config). A1 shows them read-only. */
export const bookingRules = {
  MIN_NOTICE_HOURS: 12,
  HORIZON_WEEKS: 8,
  CHANGE_CUTOFF_HOURS: 24,
  REMINDER_HOURS_BEFORE: 24,
  PENDING_HOLD_HOURS: 24,
  SLOT_STEP_MINUTES: 30,
  BUFFER_MINUTES: 0,
  TIMEZONE: "Europe/Berlin",
} as const;

export type BookingRules = {
  [K in keyof typeof bookingRules]: (typeof bookingRules)[K] extends string
    ? string
    : number;
};
