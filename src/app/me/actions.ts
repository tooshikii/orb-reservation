"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { wallToUtc } from "@/domain/time";
import { dayTime } from "@/lib/format";
import { managePath } from "@/lib/links";
import { t } from "@/messages/en";
import { BookingError } from "@/server/booking/errors";
import { publicPagesChanged } from "@/server/booking/public-cache";
import {
  cancelBookingAsStylist,
  createStylistBooking,
  moveBookingAsStylist,
  stylistDaySlots,
} from "@/server/booking/stylist-bookings";
import { syncCalendarLater } from "@/server/calendar/after";
import { getDeps } from "@/server/deps";
import { emailLater } from "@/server/email/after";
import { toFailure } from "@/server/errors";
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
  updateService,
} from "@/server/stylist/services";
import { addTimeOff, removeTimeOff } from "@/server/stylist/time-off";
import type { UpcomingBooking } from "@/server/stylist/upcoming";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : undefined;
};

/** First message per field from zod issues, via a message table. */
function fieldErrors(
  error: z.ZodError,
  messages: Record<string, string>,
  fallback: string,
) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    out[field] ??= messages[issue.message] ?? fallback;
  }
  return out;
}

/** A booking as one line, for the S4/S5 warning lists. */
export type BookingLine = { code: string; line: string };
const lines = (bookings: UpcomingBooking[]): BookingLine[] =>
  bookings.map((b) => ({
    code: b.manageToken,
    line: `${b.serviceName} · ${b.clientName} · ${dayTime(b.startsAt)}`,
  }));

// ── S1 ───────────────────────────────────────────────────────────────────

export async function setAccentAction(f: FormData) {
  const { stylist } = await requireStylist();
  const accent = accentSchema.safeParse(str(f, "accent"));
  if (accent.success) {
    const { db } = await getDeps();
    await setAccent(db, stylist.id, accent.data);
    publicPagesChanged();
  }
  revalidatePath("/me");
}

// ── S2/S3 ────────────────────────────────────────────────────────────────

export async function moveServiceAction(f: FormData) {
  const { stylist } = await requireStylist();
  const dir = str(f, "dir") === "up" ? "up" : "down";
  const { db } = await getDeps();
  await moveService(db, stylist.id, str(f, "id") ?? "", dir);
  publicPagesChanged();
  revalidatePath("/me/services");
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
    hasGap: f.get("hasGap") === "on",
    gapStartMin: str(f, "gapStartMin") ?? "",
    gapLengthMin: str(f, "gapLengthMin") ?? "",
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

export type HoursState = { error?: string; outside?: BookingLine[] };

export async function saveHoursAction(
  _prev: HoursState,
  f: FormData,
): Promise<HoursState> {
  const { stylist } = await requireStylist();
  const e = t.me.hoursPage.errors;
  let ranges: unknown;
  try {
    ranges = JSON.parse(str(f, "ranges") ?? "[]");
  } catch {
    return { error: e.generic };
  }
  const parsed = hoursSchema.safeParse({
    startsWeek: str(f, "startsWeek"),
    ranges,
  });
  if (!parsed.success) {
    const key = parsed.error.issues[0]?.message as keyof typeof e;
    return { error: e[key] ?? e.generic };
  }
  const deps = await getDeps();
  const { outside } = await saveHours(deps, stylist.id, parsed.data);
  publicPagesChanged(); // live/draft status may change
  revalidatePath("/me", "layout");
  return { outside: lines(outside) };
}

// ── S5 ───────────────────────────────────────────────────────────────────

export type TimeOffState = {
  errors?: Record<string, string>;
  clashes?: BookingLine[];
  added?: number;
};

export async function addTimeOffAction(
  prev: TimeOffState,
  f: FormData,
): Promise<TimeOffState> {
  const { stylist } = await requireStylist();
  const parsed = timeOffSchema.safeParse({
    kind: str(f, "kind"),
    fromDate: str(f, "fromDate"),
    toDate: str(f, "toDate") || undefined,
    wholeDays: f.get("wholeDays") === "on",
    fromTime: str(f, "fromTime"),
    toTime: str(f, "toTime"),
    note: str(f, "note"),
  });
  const e = t.me.timeOffPage.errors;
  if (!parsed.success)
    return { errors: fieldErrors(parsed.error, e, e.generic) };
  const deps = await getDeps();
  const { clashes } = await addTimeOff(
    deps.db,
    stylist.id,
    deps.now,
    parsed.data,
  );
  revalidatePath("/me", "layout");
  return { clashes: lines(clashes), added: (prev.added ?? 0) + 1 };
}

export async function removeTimeOffAction(f: FormData) {
  const { stylist } = await requireStylist();
  const { db } = await getDeps();
  await removeTimeOff(db, stylist.id, str(f, "id") ?? "");
  revalidatePath("/me", "layout");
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
