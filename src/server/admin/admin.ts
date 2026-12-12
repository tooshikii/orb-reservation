/** A1 admin: stylists, invites, salon details, approval switch. Callers check `user.role = admin`. */
import { asc, count, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { getSalon } from "@/server/booking/bookings";
import { emailCtx, inviteEmail } from "@/server/email/compose";
import { type EmailDeps, trySend } from "@/server/email/notify";
import type { InviteInput } from "@/server/stylist/schemas";

/** Stylists with what A1 shows: live state, calendar, visible services, hours set. */
export async function listStylists(db: Db) {
  const [rows, services, hours] = await Promise.all([
    db
      .select({
        id: s.stylist.id,
        slug: s.stylist.slug,
        displayName: s.stylist.displayName,
        status: s.stylist.status,
        calendarStatus: s.stylist.calendarStatus,
        email: s.user.email,
      })
      .from(s.stylist)
      .innerJoin(s.user, eq(s.user.id, s.stylist.userId))
      .orderBy(asc(s.stylist.displayName)),
    db
      .select({ stylistId: s.service.stylistId, n: count() })
      .from(s.service)
      .where(eq(s.service.hidden, false))
      .groupBy(s.service.stylistId),
    db
      .select({ stylistId: s.workingHours.stylistId, n: count() })
      .from(s.workingHours)
      .groupBy(s.workingHours.stylistId),
  ]);
  return rows.map((r) => ({
    ...r,
    serviceCount: services.find((x) => x.stylistId === r.id)?.n ?? 0,
    hoursSet: hours.some((x) => x.stylistId === r.id),
  }));
}

export type InviteResult =
  | { ok: true; userId: string; stylistId: string }
  | { ok: false; error: "email_taken" | "slug_taken" };

/**
 * S-01: creates the user and a draft stylist; they sign in with Google using that email.
 * An existing user without a stylist row (the admin) just gets one.
 */
export async function inviteStylist(
  db: Db,
  input: InviteInput,
): Promise<InviteResult> {
  return db.transaction(async (tx) => {
    const [taken] = await tx
      .select({ id: s.stylist.id })
      .from(s.stylist)
      .where(eq(s.stylist.slug, input.slug));
    if (taken) return { ok: false, error: "slug_taken" };
    const [found] = await tx
      .select({ id: s.user.id, stylistId: s.stylist.id })
      .from(s.user)
      .leftJoin(s.stylist, eq(s.stylist.userId, s.user.id))
      .where(eq(s.user.email, input.email));
    if (found?.stylistId) return { ok: false, error: "email_taken" };
    const userId =
      found?.id ??
      (
        await tx
          .insert(s.user)
          .values({
            name: input.name,
            email: input.email,
            role: "stylist",
            // The admin vouches for the address; Google proves it at sign-in.
            emailVerified: true,
          })
          .returning({ id: s.user.id })
      )[0].id;
    const [stylist] = await tx
      .insert(s.stylist)
      .values({
        userId,
        slug: input.slug,
        displayName: input.name,
        instagramHandle: input.instagramHandle ?? null,
      })
      .returning({ id: s.stylist.id });
    return { ok: true, userId, stylistId: stylist.id };
  });
}

/** Invite email with the sign-in link. Logged, never thrown, on failure. */
export function sendInviteEmail(
  { email, now }: EmailDeps,
  to: { name: string; email: string },
) {
  return trySend(email, inviteEmail(to, emailCtx(now)));
}

export const getSalonSettings = (db: Db) => getSalon(db);

/** Saves address and directions (single salon row). */
export async function saveSalon(
  db: Db,
  v: { address: string; directions: string },
) {
  await db
    .insert(s.salon)
    .values({ id: 1, ...v })
    .onConflictDoUpdate({ target: s.salon.id, set: v });
}

/** Closed days block every stylist. Kept sorted, no duplicates. */
export async function addClosedDate(db: Db, date: string) {
  await db.insert(s.salon).values({ id: 1 }).onConflictDoNothing();
  await db.update(s.salon).set({
    closedDates: sql`(SELECT coalesce(array_agg(DISTINCT d ORDER BY d), '{}') FROM unnest(array_append(${s.salon.closedDates}, ${date}::date)) d)`,
  });
}

export async function removeClosedDate(db: Db, date: string) {
  await db.update(s.salon).set({
    closedDates: sql`array_remove(${s.salon.closedDates}, ${date}::date)`,
  });
}

/** OPEN OQ-01: "Stylists approve each booking". */
export async function setBookingApproval(db: Db, on: boolean) {
  await db.insert(s.salon).values({ id: 1 }).onConflictDoNothing();
  await db.update(s.salon).set({ bookingApproval: on });
}
