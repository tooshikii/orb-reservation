/** Half-open UTC interval `[start, end)`. */
export type Interval = { start: Date; end: Date };

/** Hard time can't be shared; soft time may be, with approval (ADR 0003). */
export type BlockKind = "hard" | "soft";
/** `bookingId`: the block comes from that booking (its app event in Google). */
export type Block = Interval & { kind: BlockKind; bookingId?: string };

/** How an offered start books: at once, or as a request the stylist must accept. */
export type SlotKind = "instant" | "needs_approval";

/** The parts of a service that decide when the stylist is busy. */
export type ServiceTiming = {
  durationMin: number;
  longService?: boolean;
  openingMin?: number | null;
};
