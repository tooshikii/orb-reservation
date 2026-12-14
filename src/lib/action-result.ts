import { t } from "@/messages/en";

/** Key into `t.errors`: the copy the user sees for a failure. */
export type MessageKey = keyof typeof t.errors;

export type ErrorCode =
  | "conflict"
  | "validation"
  | "db_unavailable"
  | "booking";

export type ActionFailed = {
  ok: false;
  code: ErrorCode;
  messageKey: MessageKey;
  /** Field name → message, for `validation`. */
  fields?: Record<string, string>;
};

/**
 * What a server action returns. Thrown errors lose their class and message in production,
 * so expected failures travel as data (ADR 0002).
 */
export type ActionResult<T> = { ok: true; data: T } | ActionFailed;

export function failureMessage(f: ActionFailed): string {
  return t.errors[f.messageKey];
}

/** Codes with no copy of their own: the toast says what rolled back instead. */
const USES_ROLLBACK: ReadonlySet<ErrorCode> = new Set([
  "db_unavailable",
  "validation",
]);

/** Toast copy for a failed optimistic write (handoff §3). */
export function toastMessage(f: ActionFailed, rollback: string): string {
  return USES_ROLLBACK.has(f.code) ? rollback : failureMessage(f);
}
