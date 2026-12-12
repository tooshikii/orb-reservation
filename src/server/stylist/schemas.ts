/**
 * Stylist and admin forms (S3–S6, A1). One schema per form, used in the browser and on the server.
 * Error messages are message keys; the UI maps them.
 */
import { z } from "zod";
import { addDays, wallToUtc } from "@/domain/time";
import { email, instagramHandle } from "@/server/booking/schemas";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const WALL = /^([01]\d|2[0-3]):[0-5]\d$/;

const bool = z
  .union([z.boolean(), z.literal("on"), z.literal("")])
  .optional()
  .transform((v) => v === true || v === "on");
const minutes = z.coerce.number().int();
const date = z.string().regex(ISO_DATE, "date");
const wall = z.string().regex(WALL, "time");

/** Euros as typed ("60", "12,50") to cents. */
const euros = z
  .string()
  .trim()
  .regex(/^\d{1,5}([.,]\d{1,2})?$/, "price")
  .transform((s) => Math.round(Number(s.replace(",", ".")) * 100));

/** S3 edit a service. Gap must end before the service ends (with client / break / with client). */
export const serviceSchema = z
  .object({
    name: z.string().trim().min(1, "name").max(80, "name"),
    description: z.string().trim().max(500, "description").default(""),
    price: euros,
    priceFrom: bool,
    durationMin: z.coerce
      .number({ error: "duration" })
      .int("duration")
      .min(5, "duration")
      .max(600, "duration"),
    hasGap: bool,
    gapStartMin: z.unknown().optional(),
    gapLengthMin: z.unknown().optional(),
    hidden: bool,
  })
  .transform((v, ctx) => {
    const out = {
      name: v.name,
      description: v.description,
      priceCents: v.price,
      priceFrom: v.priceFrom,
      durationMin: v.durationMin,
      gapStartMin: null as number | null,
      gapLengthMin: null as number | null,
      hidden: v.hidden,
    };
    if (!v.hasGap) return out;
    const start = minutes.min(1).safeParse(v.gapStartMin);
    const length = minutes.min(1).safeParse(v.gapLengthMin);
    if (!start.success) {
      ctx.addIssue({ code: "custom", path: ["gapStartMin"], message: "gap" });
      return z.NEVER;
    }
    if (!length.success || start.data + length.data >= v.durationMin) {
      ctx.addIssue({ code: "custom", path: ["gapLengthMin"], message: "gap" });
      return z.NEVER;
    }
    return { ...out, gapStartMin: start.data, gapLengthMin: length.data };
  });
export type ServiceInput = z.output<typeof serviceSchema>;

const range = z
  .object({
    weekday: z.coerce.number().int().min(1).max(7),
    startTime: wall,
    endTime: wall,
    everyOtherWeek: bool,
  })
  .refine((r) => r.endTime > r.startTime, {
    message: "order",
    path: ["endTime"],
  });

/** S4 working hours: all ranges for the week. `startsWeek` anchors every-other-week ranges. */
export const hoursSchema = z
  .object({
    startsWeek: z.enum(["this", "next"]).default("this"),
    ranges: z.array(range).max(28),
  })
  .superRefine((v, ctx) => {
    for (let d = 1; d <= 7; d++) {
      const day = v.ranges
        .filter((r) => r.weekday === d)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
      for (let i = 1; i < day.length; i++)
        if (day[i].startTime < day[i - 1].endTime)
          ctx.addIssue({
            code: "custom",
            path: ["ranges"],
            message: "overlap",
          });
    }
  });
export type HoursInput = z.output<typeof hoursSchema>;

/**
 * S5 time off. "I'm off": whole days (midnight to the midnight after `toDate`) or a time range.
 * "Extra hours": one day (`fromDate`) with times.
 */
export const timeOffSchema = z
  .object({
    kind: z.enum(["off", "extra"]),
    fromDate: date,
    toDate: date.optional(),
    wholeDays: bool,
    fromTime: z.string().optional(),
    toTime: z.string().optional(),
    note: z.string().trim().max(200, "note").optional(),
  })
  .transform((v, ctx) => {
    const whole = v.kind === "off" && v.wholeDays;
    const toDate = v.kind === "extra" ? v.fromDate : (v.toDate ?? v.fromDate);
    const from = whole ? "00:00" : wall.safeParse(v.fromTime);
    const to = whole ? "00:00" : wall.safeParse(v.toTime);
    if (typeof from !== "string" && !from.success) {
      ctx.addIssue({ code: "custom", path: ["fromTime"], message: "time" });
      return z.NEVER;
    }
    if (typeof to !== "string" && !to.success) {
      ctx.addIssue({ code: "custom", path: ["toTime"], message: "time" });
      return z.NEVER;
    }
    const start = wallToUtc(
      v.fromDate,
      typeof from === "string" ? from : from.data,
    );
    const end = wallToUtc(
      whole ? addDays(toDate, 1) : toDate,
      typeof to === "string" ? to : to.data,
    );
    if (end <= start) {
      ctx.addIssue({ code: "custom", path: ["toDate"], message: "order" });
      return z.NEVER;
    }
    return { kind: v.kind, start, end, note: v.note || null };
  });
export type TimeOffInput = z.output<typeof timeOffSchema>;

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    schema.optional(),
  );

/** S6 add a booking from a DM. Name plus a handle or an email. */
export const dmBookingSchema = z
  .object({
    name: z.string().trim().min(1, "name").max(100),
    instagramHandle: optional(instagramHandle),
    email: optional(email),
    serviceId: z.uuid("service"),
    startsAt: z.iso.datetime({ message: "time" }).transform((s) => new Date(s)),
    squeeze: bool,
    sendConfirmation: bool,
  })
  .refine((v) => v.instagramHandle || v.email, {
    message: "contact",
    path: ["instagramHandle"],
  })
  .transform((v) => ({
    ...v,
    sendConfirmation: !!v.email && v.sendConfirmation,
  }));
export type DmBookingInput = z.output<typeof dmBookingSchema>;

/** Path names that are routes, so no stylist may use them (design/notes.md). */
export const RESERVED_SLUGS = [
  "b",
  "me",
  "admin",
  "privacy",
  "api",
  "sign-in",
  "link-not-found",
];

export const slug = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(
    z
      .string()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "slug")
      .min(1, "slug")
      .max(30, "slug")
      .refine((s) => !RESERVED_SLUGS.includes(s), "slug"),
  );

/** A1 invite a stylist. */
export const inviteSchema = z.object({
  name: z.string().trim().min(1, "name").max(60, "name"),
  email: email,
  slug,
  instagramHandle: optional(instagramHandle),
});
export type InviteInput = z.output<typeof inviteSchema>;

/** A1 salon details. */
export const salonSchema = z.object({
  address: z.string().trim().max(200, "address"),
  directions: z.string().trim().max(500, "directions"),
});

export const closedDateSchema = date;

export const accentSchema = z.enum([
  "ice",
  "acid",
  "bubble",
  "tangerine",
  "lilac",
  "mint",
]);
