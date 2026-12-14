import type { ActionFailed, ErrorCode, MessageKey } from "@/lib/action-result";
import { BookingError } from "./booking/errors";

/**
 * Expected failure the user can act on. Minimal stand-in for the error-handling handoff (A4):
 * swap this file when that lands.
 */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly messageKey: MessageKey,
  ) {
    super(code);
    this.name = "AppError";
  }
}

/** Someone else took the time (DB `no_overlap` or busy times). */
export class ConflictError extends AppError {
  constructor() {
    super("conflict", "conflict");
    this.name = "ConflictError";
  }
}

/** Bad input. `fields` holds one message per field. */
export class ValidationError extends AppError {
  constructor(readonly fields: Record<string, string>) {
    super("validation", "validation");
    this.name = "ValidationError";
  }
}

/** The database can't be reached. Generic copy; never retried automatically. */
export class DbUnavailableError extends AppError {
  constructor() {
    super("db_unavailable", "generic");
    this.name = "DbUnavailableError";
  }
}

const DB_DOWN = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "CONNECT_TIMEOUT",
  "CONNECTION_CLOSED",
  "57P01", // admin_shutdown
  "57P03", // cannot_connect_now
  "53300", // too_many_connections
]);

function isDbDown(err: unknown): boolean {
  const e = err as { code?: unknown; cause?: { code?: unknown } };
  const code = e?.code ?? e?.cause?.code;
  return typeof code === "string" && DB_DOWN.has(code);
}

/** Failure result for an expected error; null for a bug (let it reach the error page). */
export function toFailure(err: unknown): ActionFailed | null {
  if (err instanceof BookingError) {
    const race = err.code === "slot_taken" || err.code === "not_offered";
    return race
      ? { ok: false, code: "conflict", messageKey: "conflict" }
      : { ok: false, code: "booking", messageKey: err.code };
  }
  if (err instanceof ValidationError)
    return {
      ok: false,
      code: err.code,
      messageKey: err.messageKey,
      fields: err.fields,
    };
  if (err instanceof AppError)
    return { ok: false, code: err.code, messageKey: err.messageKey };
  if (isDbDown(err))
    return { ok: false, code: "db_unavailable", messageKey: "generic" };
  return null;
}
