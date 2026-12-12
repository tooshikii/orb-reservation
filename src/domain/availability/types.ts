/** Half-open UTC interval `[start, end)`. */
export type Interval = { start: Date; end: Date };

/** The parts of a service that decide when the stylist is busy. */
export type ServiceTiming = {
  durationMin: number;
  gapStartMin?: number | null;
  gapLengthMin?: number | null;
};
