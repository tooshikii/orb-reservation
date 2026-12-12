import { and, count, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";

type Conn = Pick<Db, "select" | "update">;

/** S-01: page is `live` with at least one visible service and some working hours, else `draft`. */
export async function refreshStatus(db: Conn, stylistId: string) {
  const [[services], [hours]] = await Promise.all([
    db
      .select({ n: count() })
      .from(s.service)
      .where(
        and(eq(s.service.stylistId, stylistId), eq(s.service.hidden, false)),
      ),
    db
      .select({ n: count() })
      .from(s.workingHours)
      .where(eq(s.workingHours.stylistId, stylistId)),
  ]);
  const status = services.n > 0 && hours.n > 0 ? "live" : "draft";
  await db.update(s.stylist).set({ status }).where(eq(s.stylist.id, stylistId));
  return status;
}
