import type { z } from "zod";

/** First message per field from zod issues, via a message table. */
export function fieldErrors(
  error: z.ZodError,
  messages: Record<string, string>,
  fallback: string,
) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    out[field] ??= messages[issue.message] ?? fallback;
  }
  return out;
}
