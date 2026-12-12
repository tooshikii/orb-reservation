"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { dateIn } from "@/domain/time";
import { clientIp } from "@/lib/client-ip";
import { managePath, qs } from "@/lib/links";
import { t } from "@/messages/en";
import {
  addReminderEmail,
  cancelBooking,
  createOnlineBooking,
  rescheduleBooking,
} from "@/server/booking/bookings";
import { BookingError } from "@/server/booking/errors";
import { checkManageCode } from "@/server/booking/manage-guard";
import { detailsSchema } from "@/server/booking/schemas";
import { syncCalendarLater } from "@/server/calendar/after";
import { getDeps } from "@/server/deps";
import { emailLater } from "@/server/email/after";

export type FormValues = {
  name?: string;
  instagramHandle?: string;
  email?: string;
  note?: string;
  reminder?: boolean;
};
export type FormState = {
  errors?: Partial<
    Record<"name" | "handle" | "email" | "note" | "form", string>
  >;
  /** What the client typed, so a failed submit doesn't clear the form. */
  values?: FormValues;
};

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : undefined;
};

function parseStart(f: FormData): Date | null {
  const d = new Date(str(f, "t") ?? "");
  return Number.isNaN(d.getTime()) ? null : d;
}

/** C3 → C4. On a lost race, back to C2 with the "just taken" toast. */
export async function bookAction(
  _prev: FormState,
  f: FormData,
): Promise<FormState> {
  const slug = str(f, "slug") ?? "";
  const serviceId = str(f, "serviceId") ?? "";
  const startsAt = parseStart(f);
  const contact = str(f, "contact");
  const raw = {
    contact,
    name: str(f, "name"),
    instagramHandle: str(f, "instagramHandle"),
    email: str(f, "email"),
    reminder: f.get("reminder") === "on",
    note: str(f, "note") || undefined,
  };
  const parsed = detailsSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: FormState["errors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "name") errors.name = t.details.errors.name;
      else if (field === "instagramHandle")
        errors.handle = t.details.errors.handle;
      else if (field === "email") errors.email = t.details.errors.email;
      else if (field === "note") errors.note = t.details.errors.note;
      else errors.form = t.details.errors.generic;
    }
    return { errors, values: raw };
  }
  if (!startsAt)
    return { errors: { form: t.details.errors.generic }, values: raw };

  let token: string;
  try {
    const deps = await getDeps();
    const booking = await createOnlineBooking(deps, {
      slug,
      serviceId,
      startsAt,
      details: parsed.data,
    });
    token = booking.manageToken;
    syncCalendarLater(deps, booking.id);
    emailLater(deps, booking.id, { type: "booked" });
  } catch (err) {
    if (
      err instanceof BookingError &&
      (err.code === "slot_taken" || err.code === "not_offered")
    ) {
      const d = dateIn(startsAt);
      redirect(
        `/${slug}/${serviceId}/time${qs({ d, err: "taken", ig: str(f, "ig") })}`,
      );
    }
    if (err instanceof BookingError)
      return { errors: { form: t.errors[err.code] }, values: raw };
    throw err;
  }
  // C4 shows what was entered here, not the merged returning-client record.
  redirect(`${managePath(token)}?booked=${parsed.data.contact}`);
}

/**
 * Deps for an action on a manage code from the form body. Actions can be posted from any page,
 * so the proxy's URL check doesn't cover them: same gate, same answer for every miss.
 */
async function depsForCode(token: string) {
  const deps = await getDeps();
  const ip = clientIp(await headers());
  if ((await checkManageCode(deps.db, token, ip, deps.now)) !== "ok")
    redirect("/link-not-found");
  return deps;
}

/** C6 change time: move to the chosen time. */
export async function rescheduleAction(f: FormData) {
  const token = str(f, "token") ?? "";
  const deps = await depsForCode(token);
  const startsAt = parseStart(f);
  if (!startsAt) redirect(`/b/${token}/change`);
  try {
    const moved = await rescheduleBooking(deps, { token, startsAt });
    syncCalendarLater(deps, moved.id);
    emailLater(deps, moved.id, {
      type: "changed",
      previousStartsAt: moved.previousStartsAt,
    });
  } catch (err) {
    if (
      err instanceof BookingError &&
      (err.code === "slot_taken" || err.code === "not_offered")
    ) {
      redirect(
        `/b/${token}/change${qs({ d: dateIn(startsAt), err: "taken" })}`,
      );
    }
    if (err instanceof BookingError)
      redirect(`/b/${token}${qs({ err: err.code })}`);
    throw err;
  }
  redirect(`/b/${token}?moved=1`);
}

/** C7: cancel. */
export async function cancelAction(f: FormData) {
  const token = str(f, "token") ?? "";
  const deps = await depsForCode(token);
  try {
    const cancelled = await cancelBooking(deps, {
      token,
      reason: str(f, "reason")?.slice(0, 500),
    });
    syncCalendarLater(deps, cancelled.id);
    emailLater(deps, cancelled.id, { type: "cancelled" });
  } catch (err) {
    if (err instanceof BookingError)
      redirect(`/b/${token}${qs({ err: err.code })}`);
    throw err;
  }
  redirect(`/b/${token}`);
}

export type ReminderState = { done?: boolean; error?: string };

/** C4b: add an email for the reminder. */
export async function addReminderAction(
  _prev: ReminderState,
  f: FormData,
): Promise<ReminderState> {
  const token = str(f, "token") ?? "";
  const deps = await depsForCode(token);
  try {
    await addReminderEmail(deps, {
      token,
      email: str(f, "email") ?? "",
    });
    return { done: true };
  } catch (err) {
    if (err instanceof BookingError) return { error: t.errors[err.code] };
    return { error: t.details.errors.email };
  }
}
