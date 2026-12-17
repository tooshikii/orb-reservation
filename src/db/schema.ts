/**
 * Drizzle schema. Spec: docs/handoff/architecture/data-model.md.
 * All times are UTC `timestamptz`. The `booking_block` overlap guard is raw SQL in a custom migration.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  smallint,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const tstz = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => tstz("created_at").notNull().defaultNow();
const updatedAt = () =>
  tstz("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/** Half-open UTC range `[start, end)`. */
export type Range = { start: Date; end: Date };

/** Postgres `tstzrange`, mapped to `{ start, end }`. Always `[)`. */
export const tstzrange = customType<{ data: Range; driverData: string }>({
  dataType: () => "tstzrange",
  toDriver: ({ start, end }) => `[${start.toISOString()},${end.toISOString()})`,
  fromDriver: (value) => {
    const [start, end] = value
      .slice(1, -1)
      .split(",")
      .map((s) => new Date(s.replaceAll('"', "")));
    return { start, end };
  },
});

// ── Enums ────────────────────────────────────────────────────────────────

export const userRole = pgEnum("user_role", ["stylist", "admin"]);
export const accent = pgEnum("accent", [
  "ice",
  "acid",
  "bubble",
  "tangerine",
  "lilac",
  "mint",
]);
export const stylistStatus = pgEnum("stylist_status", ["draft", "live"]);
export const calendarStatus = pgEnum("calendar_status", [
  "connected",
  "needs_reconnect",
  "none",
]);
export const timeOffKind = pgEnum("time_off_kind", ["off", "extra"]);
export const bookingStatus = pgEnum("booking_status", [
  "pending",
  "confirmed",
  "cancelled",
]);
export const cancelReason = pgEnum("cancel_reason", [
  "client",
  "stylist",
  "declined",
  "expired",
]);
export const bookingSource = pgEnum("booking_source", ["online", "stylist"]);
/** How the client asked to be reached for this booking (C3 switch). */
export const bookingContact = pgEnum("booking_contact", ["instagram", "email"]);
export const gcalSync = pgEnum("gcal_sync", ["ok", "pending", "failed"]);

// ── Auth (Better Auth shape, ADR 0001) ───────────────────────────────────

/** Signed-in person. `admin` may also own a `stylist` row. */
export const user = pgTable("user", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: userRole("role").notNull().default("stylist"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable("session", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: tstz("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const account = pgTable("account", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: tstz("access_token_expires_at"),
  refreshTokenExpiresAt: tstz("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const verification = pgTable("verification", {
  id: uuid("id").primaryKey().defaultRandom(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: tstz("expires_at").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ── Salon and stylists ───────────────────────────────────────────────────

/** Single row (id = 1). Closed dates block every stylist. */
export const salon = pgTable(
  "salon",
  {
    id: smallint("id").primaryKey().default(1),
    address: text("address").notNull().default(""),
    directions: text("directions").notNull().default(""),
    closedDates: date("closed_dates", { mode: "string" })
      .array()
      .notNull()
      .default(sql`'{}'`),
  },
  (t) => [check("salon_single_row", sql`${t.id} = 1`)],
);

export const stylist = pgTable("stylist", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "restrict" }),
  slug: text("slug").notNull().unique(),
  displayName: text("display_name").notNull(),
  instagramHandle: text("instagram_handle"),
  photoUrl: text("photo_url"),
  accent: accent("accent").notNull().default("ice"),
  status: stylistStatus("status").notNull().default("draft"),
  googleCalendarId: text("google_calendar_id"),
  /** Encrypted with TOKEN_ENCRYPTION_KEY. */
  googleRefreshToken: text("google_refresh_token"),
  calendarStatus: calendarStatus("calendar_status").notNull().default("none"),
  /** Any-stylist booking order, lowest first (later, OPEN OQ-16). Unused in the trial. */
  priority: integer("priority"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Long service: the first `opening_min` minutes are hard time, the rest soft (ADR 0003). */
export const service = pgTable(
  "service",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    stylistId: uuid("stylist_id")
      .notNull()
      .references(() => stylist.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    priceCents: integer("price_cents").notNull(),
    priceFrom: boolean("price_from").notNull().default(false),
    durationMin: integer("duration_min").notNull(),
    longService: boolean("long_service").notNull().default(false),
    openingMin: integer("opening_min"),
    hidden: boolean("hidden").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("service_stylist_idx").on(t.stylistId, t.sortOrder),
    check("service_duration_positive", sql`${t.durationMin} > 0`),
    check("service_price_non_negative", sql`${t.priceCents} >= 0`),
    check(
      "service_opening",
      sql`(NOT ${t.longService} AND ${t.openingMin} IS NULL) OR (
        ${t.longService} AND ${t.openingMin} IS NOT NULL AND ${t.openingMin} >= 15
        AND ${t.openingMin} <= ${t.durationMin} - 15)`,
    ),
  ],
);

/** Wall-clock ranges in Europe/Berlin. Several rows per weekday allowed. */
export const workingHours = pgTable(
  "working_hours",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    stylistId: uuid("stylist_id")
      .notNull()
      .references(() => stylist.id, { onDelete: "cascade" }),
    /** ISO weekday: 1 = Monday … 7 = Sunday. */
    weekday: smallint("weekday").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    everyOtherWeek: boolean("every_other_week").notNull().default(false),
    /** A date in a week that counts, for every-other-week. */
    anchorDate: date("anchor_date", { mode: "string" }),
  },
  (t) => [
    index("working_hours_stylist_idx").on(t.stylistId),
    check("working_hours_weekday", sql`${t.weekday} BETWEEN 1 AND 7`),
    check("working_hours_order", sql`${t.endTime} > ${t.startTime}`),
    check(
      "working_hours_anchor",
      sql`NOT ${t.everyOtherWeek} OR ${t.anchorDate} IS NOT NULL`,
    ),
  ],
);

/** `off` removes working time; `extra` adds it. */
export const timeOff = pgTable(
  "time_off",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    stylistId: uuid("stylist_id")
      .notNull()
      .references(() => stylist.id, { onDelete: "cascade" }),
    kind: timeOffKind("kind").notNull(),
    startsAt: tstz("starts_at").notNull(),
    endsAt: tstz("ends_at").notNull(),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [
    index("time_off_stylist_idx").on(t.stylistId, t.startsAt),
    check("time_off_order", sql`${t.endsAt} > ${t.startsAt}`),
  ],
);

// ── Clients and bookings ─────────────────────────────────────────────────

/** Minimum data: name plus email and/or Instagram handle. OPEN OQ-11: manual deletion. */
export const client = pgTable(
  "client",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email"),
    instagramHandle: text("instagram_handle"),
    lastBookingAt: tstz("last_booking_at"),
    createdAt: createdAt(),
  },
  (t) => [
    check(
      "client_contact",
      sql`${t.email} IS NOT NULL OR ${t.instagramHandle} IS NOT NULL`,
    ),
    index("client_email_idx").on(sql`lower(${t.email})`),
    index("client_handle_idx").on(sql`lower(${t.instagramHandle})`),
  ],
);

export const booking = pgTable(
  "booking",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    stylistId: uuid("stylist_id")
      .notNull()
      .references(() => stylist.id, { onDelete: "restrict" }),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => service.id, { onDelete: "restrict" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => client.id, { onDelete: "restrict" }),
    /** Name and price ("from" too) copied at booking time so later service edits don't change old bookings. */
    serviceName: text("service_name").notNull(),
    priceCents: integer("price_cents").notNull(),
    priceFrom: boolean("price_from").notNull().default(false),
    startsAt: tstz("starts_at").notNull(),
    endsAt: tstz("ends_at").notNull(),
    status: bookingStatus("status").notNull(),
    cancelReason: cancelReason("cancel_reason"),
    /** Client's optional free-text reason on C7. Only the stylist sees it. */
    cancelNote: text("cancel_note"),
    source: bookingSource("source").notNull(),
    /** `email`: booking emails go to the client. `instagram`: none, except a reminder they opted into (C4b). */
    contact: bookingContact("contact").notNull(),
    reminder: boolean("reminder").notNull().default(false),
    reminderSentAt: tstz("reminder_sent_at"),
    /** Set by the Resend bounce webhook; S1 flags it so the stylist can DM the client. */
    emailBouncedAt: tstz("email_bounced_at"),
    note: text("note"),
    manageToken: text("manage_token").notNull(),
    pendingExpiresAt: tstz("pending_expires_at"),
    /** Set at booking time: the time overlapped soft time (reporting). */
    needsApproval: boolean("needs_approval").notNull().default(false),
    /** Last event times read from Google (ADR 0004). Null until read, cleared when the app moves it. */
    calendarStartsAt: tstz("calendar_starts_at"),
    calendarEndsAt: tstz("calendar_ends_at"),
    /** Google start differs from `starts_at` (OPEN OQ-03 default: flag on S1, keep the app time). */
    calendarMoved: boolean("calendar_moved").notNull().default(false),
    gcalEventId: text("gcal_event_id"),
    gcalSync: gcalSync("gcal_sync").notNull().default("pending"),
    privacyNoticeVersion: text("privacy_notice_version"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("booking_manage_token_idx").on(t.manageToken),
    index("booking_stylist_start_idx").on(t.stylistId, t.startsAt),
    index("booking_reminder_idx")
      .on(t.startsAt)
      .where(
        sql`${t.reminder} AND ${t.reminderSentAt} IS NULL AND ${t.status} = 'confirmed'`,
      ),
    check("booking_order", sql`${t.endsAt} > ${t.startsAt}`),
    check("booking_note_length", sql`char_length(${t.note}) <= 500`),
    check(
      "booking_cancel_note_length",
      sql`char_length(${t.cancelNote}) <= 500`,
    ),
    check(
      "booking_cancel_reason",
      sql`(${t.status} = 'cancelled') = (${t.cancelReason} IS NOT NULL)`,
    ),
  ],
);

/**
 * Time the stylist is busy with a client: one hard row, or a hard opening + soft rest (long service).
 * `no_hard_overlap` partial exclusion constraint (custom migration) guards hard time only (ADR 0003).
 */
export const bookingBlock = pgTable(
  "booking_block",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => booking.id, { onDelete: "cascade" }),
    stylistId: uuid("stylist_id")
      .notNull()
      .references(() => stylist.id, { onDelete: "restrict" }),
    during: tstzrange("during").notNull(),
    kind: text("kind", { enum: ["hard", "soft"] }).notNull(),
  },
  (t) => [
    index("booking_block_booking_idx").on(t.bookingId),
    check("booking_block_kind", sql`${t.kind} IN ('hard', 'soft')`),
  ],
);

/** Failed `/b/{code}` lookups, for the per-IP guess limit. IP is stored as a keyed hash; rows older than the window are dropped. */
export const manageMiss = pgTable(
  "manage_miss",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ipKey: text("ip_key").notNull(),
    at: tstz("at").notNull(),
  },
  (t) => [index("manage_miss_ip_at_idx").on(t.ipKey, t.at)],
);
