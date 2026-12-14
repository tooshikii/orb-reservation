# 0002 Server actions return results, not errors

Date: 2026-12-14 · Status: accepted

## Context

Optimistic updates (loading-and-optimistic handoff) roll back and show a toast whose copy depends on the
error (`userMessageKey`, error handoff A4). C3 shows the slot-taken box only on a conflict. In a production
build, an error thrown from a server action reaches the client with its class and message stripped (only a
`digest`). The error-handling handoff (A3–A6) is not in the repo yet.

## Decision

Server code throws `AppError` subclasses (`ConflictError`, `ValidationError`, `DbUnavailableError`;
`BookingError` maps in). `runAction()` (`src/server/action.ts`) catches them and returns
`{ ok: true, data } | { ok: false, code, messageKey, fields? }`. Redirects and unknown errors are rethrown.
On the client, `PendingWrites` (`src/components/staff/pending-writes.tsx`) reads the result: a failure
clears the pending value (the rollback) and picks the toast copy with `toastMessage()`. Pending values are
plain state, not `useOptimistic`: a pending action is an async transition and would hold back navigations
(S3 saves, then goes back to S2 at once).

## Why

- One result shape for O1–O5, L3 buttons and the conflict box.
- Encoding codes in thrown messages is fragile and may still be stripped.
- Per-form `useActionState` states would duplicate the error mapping in every form.

## Consequences

- Only the minimum of A4/A6 exists: no 15 s limits, error pages, `submit_key` or logging. When the error
  handoff lands, replace `src/server/errors.ts`; the result shape stays.
- E2E fault cookies (`e2e-delay`, `e2e-action-delay`, `e2e-fail`) are read only behind `testLoginEnabled()`.
