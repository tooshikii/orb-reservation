import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";

export type Staff = NonNullable<Awaited<ReturnType<typeof getStaff>>>;
export type StaffStylist = typeof s.stylist.$inferSelect;

/** Signed-in user with their stylist row (null for an admin who isn't a stylist). */
export async function getStaff(db: Db, userId: string) {
  const [row] = await db
    .select({ user: s.user, stylist: s.stylist })
    .from(s.user)
    .leftJoin(s.stylist, eq(s.stylist.userId, s.user.id))
    .where(eq(s.user.id, userId));
  if (!row) return null;
  return { ...row, isAdmin: row.user.role === "admin" };
}
