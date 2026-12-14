"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import type { Db } from "@/db/client";
import type { ActionResult } from "@/lib/action-result";
import { t } from "@/messages/en";
import { runAction } from "@/server/action";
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
import { ValidationError } from "@/server/errors";
import { log } from "@/server/log";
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

/** An admin write behind an optimistic switch (O5): result shape, one log line per failure. */
async function adminWrite<T>(
  name: string,
  fn: (db: Db) => Promise<T>,
): Promise<ActionResult<T>> {
  const staff = await requireAdmin();
  const r = await runAction(name, async () => fn((await getDeps()).db));
  if (!r.ok)
    log.warn("optimistic_rollback", { code: r.code, userId: staff.user.id });
  else {
    publicPagesChanged();
    revalidatePath("/admin");
  }
  return r;
}

export async function addClosedDateAction(date: string) {
  return adminWrite("addClosedDate", async (db) => {
    const d = closedDateSchema.safeParse(date);
    if (!d.success) throw new ValidationError({ date: e.date ?? e.name });
    await addClosedDate(db, d.data);
    return null;
  });
}

export async function removeClosedDateAction(date: string) {
  return adminWrite("removeClosedDate", async (db) => {
    const d = closedDateSchema.safeParse(date);
    if (d.success) await removeClosedDate(db, d.data);
    return null;
  });
}

/** OPEN OQ-01 switch. */
export async function setApprovalAction(on: boolean) {
  return adminWrite("setApproval", async (db) => {
    await setBookingApproval(db, on);
    return null;
  });
}
