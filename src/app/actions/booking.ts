"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { dateIn } from "@/domain/time";
import type { ActionResult } from "@/lib/action-result";
import { clientIp } from "@/lib/client-ip";
import { managePath, qs } from "@/lib/links";
import { t } from "@/messages/en";
import { runAction } from "@/server/action";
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
import { ValidationError } from "@/server/errors";

export type FormValues = {
  name?: string;
  instagramHandle?: string;
  email?: string;
  note?: string;
  reminder?: boolean;
};
export type DetailField = "name" | "handle" | "email" | "note" | "form";

/** C3 state: the last result, and what the client typed so nothing is lost. */
export type BookState = {
  result?: ActionResult<{ href: string }>;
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

function detailErrors(error: z.ZodError) {
  const errors: Partial<Record<DetailField, string>> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (field === "name") errors.name = t.details.errors.name;
    else if (field === "instagramHandle")
      errors.handle = t.details.errors.handle;
    else if (field === "email") errors.email = t.details.errors.email;
    else if (field === "note") errors.note = t.details.errors.note;
    else errors.form = t.details.errors.generic;
  }
  return errors;
}

/**
 * C3 Book it. Returns the C4 link; the form pushes to it (so the card can morph, T2).
 * A lost race comes back as `conflict`: C3 shows the box and keeps the typed values (A6).
 */
export async function bookAction(
  _prev: BookState,
  f: FormData,
): Promise<BookState> {
  const startsAt = parseStart(f);
  const raw = {
    contact: str(f, "contact"),
    name: str(f, "name"),
    instagramHandle: str(f, "instagramHandle"),
    email: str(f, "email"),
    reminder: f.get("reminder") === "on",
    note: str(f, "note") || undefined,
  };
  const result = await runAction("book", async () => {
    const parsed = detailsSchema.safeParse(raw);
    if (!parsed.success) throw new ValidationError(detailErrors(parsed.error));
    if (!startsAt)
      throw new ValidationError({ form: t.details.errors.generic });
    const deps = await getDeps();
    const booking = await createOnlineBooking(deps, {
      slug: str(f, "slug") ?? "",
      serviceId: str(f, "serviceId") ?? "",
      startsAt,
      details: parsed.data,
      expectedKind:
        str(f, "k") === "needs_approval" ? "needs_approval" : "instant",
    });
    syncCalendarLater(deps, booking.id);
    emailLater(deps, booking.id, { type: "booked" });
    // C4 shows what was entered here, not the merged returning-client record.
    return {
      href: `${managePath(booking.manageToken)}?booked=${parsed.data.contact}`,
    };
  });
  return { result, values: raw };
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
