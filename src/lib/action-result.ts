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

/** Client-side throw for a failed result, so a transition rolls back. */
export class ActionFailure extends Error {
  readonly code: ErrorCode;
  readonly failed: ActionFailed;
  constructor(failed: ActionFailed) {
    super(failed.code);
    this.name = "ActionFailure";
    this.code = failed.code;
    this.failed = failed;
  }
}

/** Data of an ok result; throws `ActionFailure` otherwise. */
export function unwrap<T>(r: ActionResult<T>): T {
  if (!r.ok) throw new ActionFailure(r);
  return r.data;
}

export function failureMessage(f: ActionFailed): string {
  return t.errors[f.messageKey];
}
