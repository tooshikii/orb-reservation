/**
 * Minimal structured log. Stand-in for the error handoff's B1 logger: keep fields to
 * ids and codes (no names, emails or notes).
 */
export const log = {
  warn(msg: string, fields: Record<string, string | number | undefined>) {
    console.warn(JSON.stringify({ level: "warn", msg, ...fields }));
  },
};
