export type BookingErrorCode =
  | "not_found"
  | "not_offered"
  | "slot_taken"
  | "past_cutoff"
  | "already_cancelled";

/** Expected booking failure. The UI maps `code` to a message. */
export class BookingError extends Error {
  constructor(readonly code: BookingErrorCode) {
    super(code);
    this.name = "BookingError";
  }
}

const EXCLUSION_VIOLATION = "23P01";

/** True if a DB error is the `no_overlap` constraint (someone else took the slot). */
export function isOverlapError(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return (
    e?.code === EXCLUSION_VIOLATION || e?.cause?.code === EXCLUSION_VIOLATION
  );
}

const UNIQUE_VIOLATION = "23505";

/** True if a DB error is a unique violation on `constraint` (e.g. a manage code drawn twice). */
export function isUniqueError(err: unknown, constraint: string): boolean {
  const e = err as {
    code?: string;
    constraint_name?: string;
    cause?: { code?: string; constraint_name?: string };
  };
  const pg = e?.code ? e : e?.cause;
  return pg?.code === UNIQUE_VIOLATION && pg.constraint_name === constraint;
}
