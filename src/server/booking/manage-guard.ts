import { createHmac } from "node:crypto";
import { and, count, eq, gte, lt } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { normalizeManageCode } from "@/domain/booking/manage-code";

/** Misses per IP per hour on `/b/*` before 429. Spec: data-model.md "Manage token". */
export const MISS_LIMIT = 20;
const WINDOW_MS = 60 * 60 * 1000;

/** Keyed hash, so the table never holds a raw IP. */
function ipKey(ip: string): string {
  return createHmac("sha256", process.env.AUTH_SECRET || "dev-only")
    .update(ip)
    .digest("base64url");
}

/** Counts one failed lookup; drops rows past the window. */
export async function recordMiss(db: Db, ip: string, now: Date) {
  await db
    .delete(s.manageMiss)
    .where(lt(s.manageMiss.at, new Date(now.getTime() - WINDOW_MS)));
  await db.insert(s.manageMiss).values({ ipKey: ipKey(ip), at: now });
}

/** True once this IP reached the limit within the last hour. */
export async function tooManyMisses(db: Db, ip: string, now: Date) {
  const [row] = await db
    .select({ n: count() })
    .from(s.manageMiss)
    .where(
      and(
        eq(s.manageMiss.ipKey, ipKey(ip)),
        gte(s.manageMiss.at, new Date(now.getTime() - WINDOW_MS)),
      ),
    );
  return (row?.n ?? 0) >= MISS_LIMIT;
}

/** True if `/b/{code}` names a booking (code typed loosely, as on the page). */
export async function manageCodeExists(db: Db, input: string) {
  const code = normalizeManageCode(input);
  if (!code) return false;
  const [row] = await db
    .select({ id: s.booking.id })
    .from(s.booking)
    .where(eq(s.booking.manageToken, code))
    .limit(1);
  return Boolean(row);
}

/**
 * The one gate for every use of a manage code: proxy (URL) and server actions (form body).
 * "blocked" once the IP hit the limit; "miss" counts toward it.
 */
export async function checkManageCode(
  db: Db,
  code: string,
  ip: string,
  now: Date,
): Promise<"ok" | "miss" | "blocked"> {
  if (await tooManyMisses(db, ip, now)) return "blocked";
  if (await manageCodeExists(db, code)) return "ok";
  await recordMiss(db, ip, now);
  return "miss";
}
