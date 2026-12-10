"use server";

import { redirect } from "next/navigation";
import { dateIn } from "@/domain/time";
import { managePath, qs } from "@/lib/links";
import { t } from "@/messages/en";
import {
  addReminderEmail,
  cancelBooking,
  createOnlineBooking,
  rescheduleBooking,
} from "@/server/booking/bookings";
import { BookingError } from "@/server/booking/errors";
import { detailsSchema } from "@/server/booking/schemas";
import { getDeps } from "@/server/deps";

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
    const booking = await createOnlineBooking(await getDeps(), {
      slug,
      serviceId,
      startsAt,
      details: parsed.data,
    });
    token = booking.manageToken;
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
  redirect(`${managePath(token)}?booked=1`);
}

/** C-07: move to the chosen time. */
export async function rescheduleAction(f: FormData) {
  const token = str(f, "token") ?? "";
  const startsAt = parseStart(f);
  if (!startsAt) redirect(`/b/${token}/change`);
  try {
    await rescheduleBooking(await getDeps(), { token, startsAt });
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

/** C-08: cancel. */
export async function cancelAction(f: FormData) {
  const token = str(f, "token") ?? "";
  try {
    await cancelBooking(await getDeps(), {
      token,
      reason: str(f, "reason")?.slice(0, 500),
    });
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
  try {
    await addReminderEmail(await getDeps(), {
      token: str(f, "token") ?? "",
      email: str(f, "email") ?? "",
    });
    return { done: true };
  } catch (err) {
    if (err instanceof BookingError) return { error: t.errors[err.code] };
    return { error: t.details.errors.email };
  }
}
