"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { wallToUtc } from "@/domain/time";
import type { ActionResult } from "@/lib/action-result";
import { fieldErrors } from "@/lib/field-errors";
import { dayTime } from "@/lib/format";
import { managePath } from "@/lib/links";
import { t } from "@/messages/en";
import { runOptimistic } from "@/server/action";
import { BookingError } from "@/server/booking/errors";
import { publicPagesChanged } from "@/server/booking/public-cache";
import {
  acceptBooking,
  cancelBookingAsStylist,
  createStylistBooking,
  declineBooking,
  moveBookingAsStylist,
  stylistDaySlots,
} from "@/server/booking/stylist-bookings";
import { syncCalendarLater } from "@/server/calendar/after";
import { type AppDeps, getDeps } from "@/server/deps";
import { emailLater } from "@/server/email/after";
import { toFailure, ValidationError } from "@/server/errors";
import { requireStylist } from "@/server/stylist/access";
import { setAccent } from "@/server/stylist/home";
import { saveHours } from "@/server/stylist/hours";
import {
  accentSchema,
  dmBookingSchema,
  hoursSchema,
  serviceSchema,
  timeOffSchema,
} from "@/server/stylist/schemas";
import {
  createService,
  moveService,
  setServiceHidden,
  updateService,
} from "@/server/stylist/services";
import { addTimeOff, removeTimeOff } from "@/server/stylist/time-off";
import type { UpcomingBooking } from "@/server/stylist/upcoming";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : undefined;
};

/** A booking as one line, for the S4/S5 warning lists. */
export type BookingLine = { code: string; line: string };
const lines = (bookings: UpcomingBooking[]): BookingLine[] =>
  bookings.map((b) => ({
    code: b.manageToken,
    line: `${b.serviceName} · ${b.clientName} · ${dayTime(b.startsAt)}`,
  }));

/** A stylist write behind an optimistic screen (O1–O4). */
async function stylistWrite<T>(
  name: string,
  fn: (stylistId: string, deps: AppDeps) => Promise<T>,
): Promise<ActionResult<T>> {
  const { stylist } = await requireStylist();
  return runOptimistic(name, { stylistId: stylist.id }, async () =>
    fn(stylist.id, await getDeps()),
  );
}

/** After a write that C1–C3 or the stylist screens show. */
function changed() {
  publicPagesChanged();
  revalidatePath("/me", "layout");
}

// ── S1 ───────────────────────────────────────────────────────────────────

/** O4: accent pick. */
export async function setAccentAction(accent: string) {
  return stylistWrite("setAccent", async (stylistId, { db }) => {
    const parsed = accentSchema.safeParse(accent);
    if (!parsed.success) throw new ValidationError({ accent: "accent" });
    await setAccent(db, stylistId, parsed.data);
    changed();
    return null;
  });
}

// ── S2/S3 ────────────────────────────────────────────────────────────────

/** O1: S2 show/hide switch. */
export async function setServiceHiddenAction(id: string, hidden: boolean) {
  return stylistWrite("setServiceHidden", async (stylistId, { db }) => {
    if (!(await setServiceHidden(db, stylistId, id, hidden)))
      throw new ValidationError({ form: t.me.service.errors.generic });
    changed();
    return null;
  });
}

/** O1: S2 reorder. */
export async function moveServiceAction(id: string, dir: "up" | "down") {
  return stylistWrite("moveService", async (stylistId, { db }) => {
    await moveService(db, stylistId, id, dir);
    changed();
    return null;
  });
}

/** O1: S3 edit Save. The form has already gone back to S2. */
export async function updateServiceAction(
  id: string,
  values: Record<string, string | boolean>,
) {
  return stylistWrite("updateService", async (stylistId, { db }) => {
    const e = t.me.service.errors;
    const parsed = serviceSchema.safeParse(values);
    if (!parsed.success)
      throw new ValidationError(fieldErrors(parsed.error, e, e.generic));
    if (!(await updateService(db, stylistId, id, parsed.data)))
      throw new ValidationError({ form: e.generic });
    changed();
    return null;
  });
}

export type ServiceFormState = {
  errors?: Record<string, string>;
  values?: Record<string, string | boolean>;
};

export async function saveServiceAction(
  _prev: ServiceFormState,
  f: FormData,
): Promise<ServiceFormState> {
  const { stylist } = await requireStylist();
  const raw = {
    name: str(f, "name") ?? "",
    description: str(f, "description") ?? "",
    price: str(f, "price") ?? "",
    priceFrom: f.get("priceFrom") === "on",
    durationMin: str(f, "durationMin") ?? "",
    longService: f.get("longService") === "on",
    openingMin: str(f, "openingMin") ?? "",
    hidden: f.get("hidden") === "on",
  };
  const parsed = serviceSchema.safeParse(raw);
  const e = t.me.service.errors;
  if (!parsed.success)
    return { errors: fieldErrors(parsed.error, e, e.generic), values: raw };
  const { db } = await getDeps();
  const id = str(f, "id");
  const saved = id
    ? await updateService(db, stylist.id, id, parsed.data)
    : await createService(db, stylist.id, parsed.data);
  if (!saved) return { errors: { form: e.generic }, values: raw };
  publicPagesChanged();
  revalidatePath("/me", "layout");
  redirect("/me/services");
}

// ── S4 ───────────────────────────────────────────────────────────────────

/** O3: save the week. Returns bookings now outside the hours. */
export async function saveHoursAction(input: {
  ranges: unknown;
  startsWeek: string | undefined;
}) {
  return stylistWrite("saveHours", async (stylistId, deps) => {
    const e = t.me.hoursPage.errors;
    const parsed = hoursSchema.safeParse(input);
    if (!parsed.success) {
      const key = parsed.error.issues[0]?.message as keyof typeof e;
      throw new ValidationError({ form: e[key] ?? e.generic });
    }
    const { outside } = await saveHours(deps, stylistId, parsed.data);
    changed(); // live/draft status may change
    return { outside: lines(outside) };
  });
}

// ── S5 ───────────────────────────────────────────────────────────────────

/** O2: add time off / extra hours. Returns bookings inside the range. */
export async function addTimeOffAction(
  values: Record<string, string | boolean>,
) {
  return stylistWrite("addTimeOff", async (stylistId, deps) => {
    const e = t.me.timeOffPage.errors;
    const parsed = timeOffSchema.safeParse({
      ...values,
      toDate: values.toDate || undefined,
    });
    if (!parsed.success)
      throw new ValidationError(fieldErrors(parsed.error, e, e.generic));
    const { entry, clashes } = await addTimeOff(
      deps.db,
      stylistId,
      deps.now,
      parsed.data,
    );
    revalidatePath("/me", "layout");
    return { id: entry.id, clashes: lines(clashes) };
  });
}

/** O2: remove time off. */
export async function removeTimeOffAction(id: string) {
  return stylistWrite("removeTimeOff", async (stylistId, { db }) => {
    await removeTimeOff(db, stylistId, id);
    revalidatePath("/me", "layout");
    return null;
  });
}

// ── S6 and S-08 ──────────────────────────────────────────────────────────

export type SlotList = {
  status: "free" | "off" | "full";
  slots: { iso: string; label: string }[];
};

/** Free starts for the S6 / move pickers. */
export async function slotsAction(q: {
  serviceId: string;
  date: string;
  excludeBookingId?: string;
}): Promise<SlotList> {
  const { stylist } = await requireStylist();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(q.date)) return { status: "off", slots: [] };
  const day = await stylistDaySlots(await getDeps(), stylist.id, q).catch(
    () => null,
  );
  if (!day) return { status: "off", slots: [] };
  return {
    status: day.status,
    slots: day.slots.map((x) => ({
      iso: x.start.toISOString(),
      label: x.label,
    })),
  };
}

/** Start from a chip (ISO), or the squeeze-in date + time. */
function startFrom(f: FormData): string | undefined {
  if (f.get("squeeze") !== "on") return str(f, "startsAt");
  const date = str(f, "date") ?? "";
  const time = str(f, "squeezeTime") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time))
    return undefined;
  return wallToUtc(date, time).toISOString();
}

export type DmFormState = {
  errors?: Record<string, string>;
  values?: Record<string, string | boolean>;
  /** Someone took the time meanwhile: show the box with the squeeze-in offer. */
  taken?: boolean;
};

export async function addBookingAction(
  _prev: DmFormState,
  f: FormData,
): Promise<DmFormState> {
  const { stylist } = await requireStylist();
  const raw = {
    name: str(f, "name") ?? "",
    instagramHandle: str(f, "instagramHandle") ?? "",
    email: str(f, "email") ?? "",
    serviceId: str(f, "serviceId") ?? "",
    date: str(f, "date") ?? "",
    squeeze: f.get("squeeze") === "on",
    squeezeTime: str(f, "squeezeTime") ?? "",
    sendConfirmation: f.get("sendConfirmation") === "on",
  };
  const e = t.me.add.errors;
  const parsed = dmBookingSchema.safeParse({ ...raw, startsAt: startFrom(f) });
  if (!parsed.success)
    return {
      errors: fieldErrors(parsed.error, e, e.time),
      values: raw,
    };
  let code: string;
  try {
    const deps = await getDeps();
    const booking = await createStylistBooking(deps, stylist.id, parsed.data);
    code = booking.manageToken;
    syncCalendarLater(deps, booking.id);
    if (parsed.data.sendConfirmation)
      emailLater(deps, booking.id, { type: "booked", by: "stylist" });
  } catch (err) {
    if (toFailure(err)?.code === "conflict")
      return { taken: true, values: raw };
    if (err instanceof BookingError)
      return { errors: { startsAt: t.errors[err.code] }, values: raw };
    throw err;
  }
  revalidatePath("/me", "layout");
  redirect(`/me/add?done=${code}`);
}

export type MoveState = { error?: string };

export async function moveBookingAction(
  _prev: MoveState,
  f: FormData,
): Promise<MoveState> {
  const { stylist } = await requireStylist();
  const code = str(f, "code") ?? "";
  const startsAt = startFrom(f);
  const at = startsAt ? new Date(startsAt) : null;
  if (!at || Number.isNaN(at.getTime())) return { error: t.me.add.errors.time };
  try {
    const deps = await getDeps();
    const moved = await moveBookingAsStylist(deps, stylist.id, {
      bookingId: str(f, "bookingId") ?? "",
      startsAt: at,
      squeeze: f.get("squeeze") === "on",
    });
    syncCalendarLater(deps, moved.id);
    emailLater(deps, moved.id, {
      type: "changed",
      previousStartsAt: moved.previousStartsAt,
      by: "stylist",
    });
  } catch (err) {
    if (err instanceof BookingError) return { error: t.errors[err.code] };
    throw err;
  }
  redirect(`/me${managePath(code)}?done=moved`);
}

export async function cancelBookingAction(f: FormData) {
  const { stylist } = await requireStylist();
  const code = str(f, "code") ?? "";
  const path = `/me${managePath(code)}`;
  try {
    const deps = await getDeps();
    const cancelled = await cancelBookingAsStylist(
      deps,
      stylist.id,
      str(f, "bookingId") ?? "",
    );
    syncCalendarLater(deps, cancelled.id);
    emailLater(deps, cancelled.id, { type: "cancelled", by: "stylist" });
  } catch (err) {
    if (!(err instanceof BookingError)) throw err;
    redirect(`${path}?error=${err.code}`);
  }
  redirect(`${path}?done=cancelled`);
}

/** S1 "Waiting for you": accept or decline a pending booking. The client hears by email. */
export async function answerPendingAction(f: FormData) {
  const { stylist } = await requireStylist();
  const id = str(f, "bookingId") ?? "";
  const yes = str(f, "answer") === "accept";
  try {
    const deps = await getDeps();
    const b = yes
      ? await acceptBooking(deps, stylist.id, id)
      : await declineBooking(deps, stylist.id, id);
    syncCalendarLater(deps, b.id);
    emailLater(deps, b.id, { type: yes ? "approved" : "declined" });
  } catch (err) {
    if (!(err instanceof BookingError)) throw err;
    revalidatePath("/me", "layout");
    redirect(`/me?error=${err.code}`);
  }
  revalidatePath("/me", "layout");
  redirect("/me");
}
