"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { t } from "@/messages/en";
import {
  addClosedDate,
  inviteStylist,
  removeClosedDate,
  saveSalon,
  sendInviteEmail,
  setBookingApproval,
} from "@/server/admin/admin";
import { publicPagesChanged } from "@/server/booking/public-cache";
import { getDeps } from "@/server/deps";
import { requireAdmin } from "@/server/stylist/access";
import {
  closedDateSchema,
  inviteSchema,
  salonSchema,
} from "@/server/stylist/schemas";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const e = t.admin.errors;
const msg = (key: string) => e[key as keyof typeof e] ?? e.name;

export type InviteState = {
  errors?: Record<string, string>;
  values?: Record<string, string>;
  invited?: string;
};

/** A1 invite: user + draft stylist, then the sign-in email after the response. */
export async function inviteAction(
  _prev: InviteState,
  f: FormData,
): Promise<InviteState> {
  await requireAdmin();
  const raw = {
    name: str(f, "name"),
    email: str(f, "email"),
    slug: str(f, "slug"),
    instagramHandle: str(f, "instagramHandle"),
  };
  const parsed = inviteSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues)
      errors[String(i.path[0])] ??= msg(i.message);
    return { errors, values: raw };
  }
  const deps = await getDeps();
  const r = await inviteStylist(deps.db, parsed.data);
  if (!r.ok)
    return {
      errors: { [r.error === "email_taken" ? "email" : "slug"]: e[r.error] },
      values: raw,
    };
  after(() => sendInviteEmail(deps, parsed.data));
  publicPagesChanged();
  revalidatePath("/admin");
  return { invited: parsed.data.name };
}

export type SalonState = { errors?: Record<string, string>; saved?: number };

export async function saveSalonAction(
  prev: SalonState,
  f: FormData,
): Promise<SalonState> {
  await requireAdmin();
  const parsed = salonSchema.safeParse({
    address: str(f, "address"),
    directions: str(f, "directions"),
  });
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues)
      errors[String(i.path[0])] ??= msg(i.message);
    return { errors };
  }
  await saveSalon((await getDeps()).db, parsed.data);
  publicPagesChanged();
  revalidatePath("/admin");
  return { saved: (prev.saved ?? 0) + 1 };
}

export async function addClosedDateAction(f: FormData) {
  await requireAdmin();
  const d = closedDateSchema.safeParse(str(f, "date"));
  if (d.success) await addClosedDate((await getDeps()).db, d.data);
  publicPagesChanged();
  revalidatePath("/admin");
}

export async function removeClosedDateAction(f: FormData) {
  await requireAdmin();
  const d = closedDateSchema.safeParse(str(f, "date"));
  if (d.success) await removeClosedDate((await getDeps()).db, d.data);
  publicPagesChanged();
  revalidatePath("/admin");
}

/** OPEN OQ-01 switch. */
export async function setApprovalAction(f: FormData) {
  await requireAdmin();
  await setBookingApproval((await getDeps()).db, str(f, "on") === "1");
  publicPagesChanged();
  revalidatePath("/admin");
}
