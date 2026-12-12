/** Session gates for stylist and admin pages and actions. Redirects; never trust ids from forms. */
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { db } from "@/server/deps";
import { getStaff, type Staff, type StaffStylist } from "./staff";

/** Signed-in user, or redirect to sign-in. */
export async function requireStaff(): Promise<Staff> {
  const session = await getSession();
  const staff = session && (await getStaff(db(), session.user.id));
  if (!staff) redirect("/sign-in");
  return staff;
}

/** Signed-in stylist. An admin without a stylist row goes to /admin. */
export async function requireStylist(): Promise<
  Staff & { stylist: StaffStylist }
> {
  const staff = await requireStaff();
  if (!staff.stylist) redirect(staff.isAdmin ? "/admin" : "/sign-in");
  return { ...staff, stylist: staff.stylist };
}

/** Signed-in admin (`user.role = admin`), else back to /me. */
export async function requireAdmin(): Promise<Staff> {
  const staff = await requireStaff();
  if (!staff.isAdmin) redirect("/me");
  return staff;
}

/** The signed-in stylist, or null. For pages clients see too (/b/{code}). */
export async function currentStylist(): Promise<StaffStylist | null> {
  const session = await getSession();
  if (!session) return null;
  return (await getStaff(db(), session.user.id))?.stylist ?? null;
}
