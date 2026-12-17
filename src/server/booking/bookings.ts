/**
 * Client booking flow on the server: load, book, change, cancel.
 * Specs: stories C-03 to C-08, architecture/data-model.md, availability.md.
 * Writes set gcal_sync = pending; actions then sync the calendar (`server/calendar`) and send emails (`server/email`).
 */
import { and, asc, eq, gt, inArray, lt, ne, sql } from "drizzle-orm";
import { bookingRules } from "@/config/booking-rules";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import {
  type AvailabilityInput,
  availability,
  type DayAvailability,
  nextFree,
  offeredKind,
} from "@/domain/availability/availability";
import { busyParts, endOf } from "@/domain/availability/busy-parts";
import {
  calendarBlocks,
  type EventBooking,
} from "@/domain/availability/calendar-blocks";
import type {
  Block,
  ServiceTiming,
  SlotKind,
} from "@/domain/availability/types";
import {
  newManageCode,
  normalizeManageCode,
} from "@/domain/booking/manage-code";
import { pendingExpiresAt } from "@/domain/booking/pending";
import {
  addDays,
  dateIn,
  HOUR_MS,
  type IsoDate,
  wallToUtc,
} from "@/domain/time";
import type { BusyEvent, CalendarPort } from "@/ports/calendar";
import { BookingError, isOverlapError, isUniqueError } from "./errors";
import {
  type DetailsInput,
  detailsSchema,
  email as emailSchema,
} from "./schemas";

export type BookingDeps = { db: Db; calendar: CalendarPort; now: Date };
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Bumped whenever the /privacy text changes. OPEN OQ-11. */
export const PRIVACY_NOTICE_VERSION = "2026-12-placeholder";

// ── Reads ────────────────────────────────────────────────────────────────

export async function getSalon(db: Db | Tx) {
  const [salon] = await db.select().from(s.salon).limit(1);
  return (
    salon ?? {
      id: 1,
      address: "",
      directions: "",
      closedDates: [],
    }
  );
}

/** C1: a live stylist, their visible services in order, and the salon. Null if missing or draft. */
export async function getStylistPage({ db }: { db: Db }, slug: string) {
  const [stylist] = await db
    .select()
    .from(s.stylist)
    .where(and(eq(s.stylist.slug, slug), eq(s.stylist.status, "live")));
  if (!stylist) return null;
  const services = await db
    .select()
    .from(s.service)
    .where(
      and(eq(s.service.stylistId, stylist.id), eq(s.service.hidden, false)),
    )
    .orderBy(asc(s.service.sortOrder), asc(s.service.name));
  return { stylist, services, salon: await getSalon(db) };
}

/** C2/C3: one visible service of a live stylist. Null if missing. */
export async function getStylistService(
  deps: { db: Db },
  slug: string,
  serviceId: string,
) {
  const page = await getStylistPage(deps, slug);
  const service = page?.services.find((x) => x.id === serviceId);
  return page && service ? { ...page, service } : null;
}

type DayQuery = {
  stylistId: string;
  service: ServiceTiming;
  from: IsoDate;
  to: IsoDate;
  /** Leave this booking's own blocks and calendar event out (reschedule). */
  excludeBookingId?: string;
  /** Client reschedule: only `instant` times. */
  instantOnly?: boolean;
  /** Skip the calendar cache (re-check on submit). */
  fresh?: boolean;
};

/** This stylist's booking blocks overlapping `[start, end)`. */
async function readBlocks(
  db: Db | Tx,
  stylistId: string,
  start: Date,
  end: Date,
  excludeBookingId?: string,
): Promise<Block[]> {
  const range = sql`tstzrange(${start.toISOString()}::timestamptz, ${end.toISOString()}::timestamptz)`;
  const rows = await db
    .select({ during: s.bookingBlock.during, kind: s.bookingBlock.kind })
    .from(s.bookingBlock)
    .where(
      and(
        eq(s.bookingBlock.stylistId, stylistId),
        sql`${s.bookingBlock.during} && ${range}`,
        excludeBookingId
          ? ne(s.bookingBlock.bookingId, excludeBookingId)
          : undefined,
      ),
    );
  return rows.map((r) => ({ ...r.during, kind: r.kind }));
}

/** Calendar busy events as hard/soft blocks, using each app event's booking (ADR 0004). */
async function readCalendarBlocks(
  db: Db,
  events: BusyEvent[],
  excludeBookingId?: string,
): Promise<Block[]> {
  const ids = [
    ...new Set(events.flatMap((e) => (e.bookingId ? [e.bookingId] : []))),
  ];
  const known = new Map<string, EventBooking>();
  if (ids.length) {
    const rows = await db
      .select({
        id: s.booking.id,
        status: s.booking.status,
        longService: s.service.longService,
        openingMin: s.service.openingMin,
      })
      .from(s.booking)
      .innerJoin(s.service, eq(s.service.id, s.booking.serviceId))
      .where(inArray(s.booking.id, ids));
    for (const r of rows)
      known.set(r.id, { ...r, cancelled: r.status === "cancelled" });
  }
  return calendarBlocks(events, known, excludeBookingId);
}

/** Everything `availability()` needs for a stylist and date range, read from DB and calendar. */
async function loadInput(
  deps: BookingDeps,
  q: DayQuery,
): Promise<AvailabilityInput> {
  const { db, calendar, now } = deps;
  const start = wallToUtc(q.from, "00:00");
  const end = wallToUtc(addDays(q.to, 1), "00:00");

  const [workingHours, timeOff, salon, blocks, events] = await Promise.all([
    db
      .select()
      .from(s.workingHours)
      .where(eq(s.workingHours.stylistId, q.stylistId)),
    db
      .select()
      .from(s.timeOff)
      .where(
        and(
          eq(s.timeOff.stylistId, q.stylistId),
          lt(s.timeOff.startsAt, end),
          gt(s.timeOff.endsAt, start),
        ),
      ),
    getSalon(db),
    readBlocks(db, q.stylistId, start, end, q.excludeBookingId),
    // A booking page must still work when Google is down: fall back to no busy time.
    calendar
      .getBusy(q.stylistId, start, end, { fresh: q.fresh })
      .catch((): BusyEvent[] => []),
  ]);

  return {
    service: q.service,
    from: q.from,
    to: q.to,
    now,
    workingHours,
    timeOff: timeOff.map((t) => ({
      kind: t.kind,
      start: t.startsAt,
      end: t.endsAt,
    })),
    closedDates: salon.closedDates,
    bookingBlocks: blocks,
    busy: await readCalendarBlocks(db, events, q.excludeBookingId),
    instantOnly: q.instantOnly,
  };
}

/** C2: free start times per day. */
export async function loadDays(
  deps: BookingDeps,
  q: DayQuery,
): Promise<DayAvailability[]> {
  return availability(await loadInput(deps, q));
}

/** "Next free" chip (C2, C2b): earliest free start up to the horizon, or null. */
export async function findNextFree(
  deps: BookingDeps,
  q: Omit<DayQuery, "from" | "to">,
) {
  return nextFree(
    await loadInput(deps, {
      ...q,
      from: dateIn(deps.now),
      to: bookableUntil(deps.now),
    }),
  );
}

/** Last day a client can pick: the day before the horizon ends. */
export function bookableUntil(now: Date): IsoDate {
  return dateIn(
    new Date(now.getTime() + bookingRules.HORIZON_WEEKS * 7 * 24 * HOUR_MS - 1),
  );
}

/**
 * Re-checks a chosen start with fresh calendar data. Returns how it books and the input used.
 * With `expected` (what C2 showed), a time that books differently or is gone for a reason other
 * than another booking is `slot_changed`.
 */
export async function assertOffered(
  deps: BookingDeps,
  q: Omit<DayQuery, "from" | "to">,
  startsAt: Date,
  expected?: SlotKind,
) {
  const day = dateIn(startsAt);
  const input = await loadInput(deps, {
    fresh: true,
    ...q,
    from: day,
    to: day,
  });
  const kind = offeredKind(input, startsAt);
  // Another booking took it: A6 conflict box on C3. Anything else that changed: back to C2.
  const takenByBooking = () =>
    !kind &&
    offeredKind(
      {
        ...input,
        bookingBlocks: [],
        busy: input.busy.filter((b) => !b.bookingId),
      },
      startsAt,
    ) !== null;
  if (expected && kind !== expected && !takenByBooking())
    throw new BookingError("slot_changed");
  if (!kind) throw new BookingError("not_offered");
  return { kind, input };
}

/**
 * Inside a booking transaction: serialise with other bookings of this stylist, then re-read the
 * blocks and recompute the kind (ADR 0003). Soft time isn't in the DB constraint, so this is its guard.
 */
async function recheckLocked(
  tx: Tx,
  stylistId: string,
  input: AvailabilityInput,
  startsAt: Date,
  expected: SlotKind,
  excludeBookingId?: string,
) {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`booking:${stylistId}`}, 0))`,
  );
  const day = dateIn(startsAt);
  const bookingBlocks = await readBlocks(
    tx,
    stylistId,
    wallToUtc(day, "00:00"),
    wallToUtc(addDays(day, 1), "00:00"),
    excludeBookingId,
  );
  const kind = offeredKind({ ...input, bookingBlocks }, startsAt);
  if (!kind) throw new BookingError("slot_taken");
  if (kind !== expected) throw new BookingError("slot_changed");
}

/** Change and cancel close `CHANGE_CUTOFF_HOURS` before the start. */
export function changeCutoff(startsAt: Date): Date {
  return new Date(
    startsAt.getTime() - bookingRules.CHANGE_CUTOFF_HOURS * HOUR_MS,
  );
}

/** C4/C6/C7: a booking by its private token, with what the client may still do. */
export async function getBookingByToken(
  { db, now }: BookingDeps,
  token: string,
) {
  const code = normalizeManageCode(token);
  if (!code) return null;
  const [row] = await db
    .select({
      booking: s.booking,
      stylist: s.stylist,
      service: s.service,
      client: s.client,
    })
    .from(s.booking)
    .innerJoin(s.stylist, eq(s.stylist.id, s.booking.stylistId))
    .innerJoin(s.service, eq(s.service.id, s.booking.serviceId))
    .innerJoin(s.client, eq(s.client.id, s.booking.clientId))
    .where(eq(s.booking.manageToken, code));
  if (!row) return null;
  const cutoff = changeCutoff(row.booking.startsAt);
  const canChange = row.booking.status !== "cancelled" && now < cutoff;
  return { ...row, salon: await getSalon(db), cutoff, canChange };
}

// ── Writes ───────────────────────────────────────────────────────────────

/** Finds a returning client by email or handle, or creates one. Fills in missing contact details. */
export async function upsertClient(
  tx: Tx,
  d: { name: string; email?: string; instagramHandle?: string },
  at: Date,
) {
  const match = d.email
    ? sql`lower(${s.client.email}) = ${d.email}`
    : sql`lower(${s.client.instagramHandle}) = ${d.instagramHandle}`;
  const [found] = await tx.select().from(s.client).where(match).limit(1);
  if (found) {
    const [updated] = await tx
      .update(s.client)
      .set({
        name: d.name,
        email: found.email ?? d.email ?? null,
        instagramHandle: found.instagramHandle ?? d.instagramHandle ?? null,
        lastBookingAt: at,
      })
      .where(eq(s.client.id, found.id))
      .returning();
    return updated;
  }
  const [created] = await tx
    .insert(s.client)
    .values({
      name: d.name,
      email: d.email ?? null,
      instagramHandle: d.instagramHandle ?? null,
      lastBookingAt: at,
    })
    .returning();
  return created;
}

export async function insertBlocks(
  tx: Tx,
  booking: { id: string; stylistId: string },
  parts: Block[],
) {
  await tx.insert(s.bookingBlock).values(
    parts.map(({ kind, ...during }) => ({
      bookingId: booking.id,
      stylistId: booking.stylistId,
      during,
      kind,
    })),
  );
}

/** Fields that reset when the app moves a booking: Google times are read again (ADR 0004). */
export const MOVED_IN_APP = {
  calendarStartsAt: null,
  calendarEndsAt: null,
  calendarMoved: false,
  gcalSync: "pending",
  reminderSentAt: null,
} as const;

/** Runs a write; turns a lost race on the overlap constraint into `slot_taken`. */
export async function guardRace<T>(write: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await write();
    } catch (err) {
      if (isOverlapError(err)) throw new BookingError("slot_taken");
      // A new manage code clashed with an old one: draw again.
      if (attempt < 3 && isUniqueError(err, "booking_manage_token_idx"))
        continue;
      throw err;
    }
  }
}

/**
 * C3 → C4: book online. A `needs_approval` time makes a pending booking that holds the time;
 * it needs an email (trial). `expectedKind` is what C2 showed; a different result is `slot_changed`.
 */
export async function createOnlineBooking(
  deps: BookingDeps,
  args: {
    slug: string;
    serviceId: string;
    startsAt: Date;
    details: DetailsInput;
    expectedKind?: SlotKind;
  },
) {
  const details = detailsSchema.parse(args.details);
  const found = await getStylistService(deps, args.slug, args.serviceId);
  if (!found) throw new BookingError("not_found");
  const { stylist, service } = found;

  const { kind, input } = await assertOffered(
    deps,
    { stylistId: stylist.id, service },
    args.startsAt,
    args.expectedKind,
  );
  const pending = kind === "needs_approval";
  if (pending && details.contact !== "email")
    throw new BookingError("email_required");
  const parts = busyParts(args.startsAt, service);

  return guardRace(() =>
    deps.db.transaction(async (tx) => {
      await recheckLocked(tx, stylist.id, input, args.startsAt, kind);
      const client = await upsertClient(
        tx,
        details.contact === "email"
          ? { name: details.name, email: details.email }
          : { name: details.name, instagramHandle: details.instagramHandle },
        args.startsAt,
      );
      const [booking] = await tx
        .insert(s.booking)
        .values({
          stylistId: stylist.id,
          serviceId: service.id,
          clientId: client.id,
          serviceName: service.name,
          priceCents: service.priceCents,
          priceFrom: service.priceFrom,
          startsAt: args.startsAt,
          endsAt: endOf(parts),
          status: pending ? "pending" : "confirmed",
          needsApproval: pending,
          pendingExpiresAt: pending
            ? pendingExpiresAt(deps.now, args.startsAt)
            : null,
          source: "online",
          contact: details.contact,
          reminder: details.contact === "email" && details.reminder,
          note: details.note || null,
          manageToken: newManageCode(),
          gcalSync: "pending",
          privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
        })
        .returning();
      await insertBlocks(tx, booking, parts);
      return booking;
    }),
  );
}

async function openBooking(deps: BookingDeps, token: string) {
  const view = await getBookingByToken(deps, token);
  if (!view) throw new BookingError("not_found");
  if (view.booking.status === "cancelled")
    throw new BookingError("already_cancelled");
  if (!view.canChange) throw new BookingError("past_cutoff");
  return view;
}

/**
 * C-07: move to a new time. Only `instant` times; a pending booking moved there is confirmed.
 * Old blocks go and new ones come in one transaction. Returns the old start too.
 */
export async function rescheduleBooking(
  deps: BookingDeps,
  args: { token: string; startsAt: Date },
) {
  const { booking, service } = await openBooking(deps, args.token);
  const q = {
    stylistId: booking.stylistId,
    service,
    excludeBookingId: booking.id,
    instantOnly: true,
  };
  const { input } = await assertOffered(deps, q, args.startsAt);
  const parts = busyParts(args.startsAt, service);

  return guardRace(() =>
    deps.db.transaction(async (tx) => {
      await recheckLocked(
        tx,
        booking.stylistId,
        input,
        args.startsAt,
        "instant",
        booking.id,
      );
      await tx
        .delete(s.bookingBlock)
        .where(eq(s.bookingBlock.bookingId, booking.id));
      await insertBlocks(tx, booking, parts);
      const [moved] = await tx
        .update(s.booking)
        .set({
          startsAt: args.startsAt,
          endsAt: endOf(parts),
          status: "confirmed",
          pendingExpiresAt: null,
          ...MOVED_IN_APP,
        })
        .where(eq(s.booking.id, booking.id))
        .returning();
      return { ...moved, previousStartsAt: booking.startsAt };
    }),
  );
}

/** C-08: cancel by the client. Frees the slot at once. */
export async function cancelBooking(
  deps: BookingDeps,
  args: { token: string; reason?: string },
) {
  const { booking } = await openBooking(deps, args.token);
  return deps.db.transaction(async (tx) => {
    await tx
      .delete(s.bookingBlock)
      .where(eq(s.bookingBlock.bookingId, booking.id));
    const [cancelled] = await tx
      .update(s.booking)
      .set({
        status: "cancelled",
        cancelReason: "client",
        cancelNote: args.reason?.trim() || null,
        gcalSync: "pending",
      })
      .where(eq(s.booking.id, booking.id))
      .returning();
    return cancelled;
  });
}

/** C4b: a handle-only client adds an email for the day-before reminder. */
export async function addReminderEmail(
  deps: BookingDeps,
  args: { token: string; email: string },
) {
  const email = emailSchema.parse(args.email);
  const { booking } = await openBooking(deps, args.token);
  return deps.db.transaction(async (tx) => {
    await tx
      .update(s.client)
      .set({ email })
      .where(eq(s.client.id, booking.clientId));
    const [updated] = await tx
      .update(s.booking)
      .set({ reminder: true })
      .where(eq(s.booking.id, booking.id))
      .returning();
    return updated;
  });
}
