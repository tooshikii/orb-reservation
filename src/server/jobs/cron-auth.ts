import { timingSafeEqual } from "node:crypto";

/** `/api/jobs/*` guard: `Authorization: Bearer {CRON_SECRET}` (what Vercel Cron sends). No secret, no access. */
export function cronAuthorized(
  headers: Headers,
  secret = process.env.CRON_SECRET,
): boolean {
  if (!secret) return false;
  const got = Buffer.from(headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}
