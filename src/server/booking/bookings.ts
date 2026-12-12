/**
 * Client booking flow on the server: load, book, change, cancel.
 * Specs: stories C-03 to C-08, architecture/data-model.md, availability.md.
 * Writes set gcal_sync = pending; actions then sync the calendar (`server/calendar`) and send emails (`server/email`).
 */
import { and, asc, eq, gt, lt, ne, sql } from "drizzle-orm";
import { bookingRules } from "@/config/booking-rules";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import {
  availability,
  type DayAvailability,
  isStartOffered,
  nextFree,
} from "@/domain/availability/availability";
import { busyParts } from "@/domain/availability/busy-parts";
import type { Interval } from "@/domain/availability/types";
import {
  newManageCode,
  normalizeManageCode,
} from "@/domain/booking/manage-code";
import { addDays, dateIn, type IsoDate, wallToUtc } from "@/domain/time";
import type { CalendarPort } from "@/ports/calendar";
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

const HOUR = 3_600_000;

// ── Reads ────────────────────────────────────────────────────────────────

export async function getSalon(db: Db | Tx) {
  const [salon] = await db.select().from(s.salon).limit(1);
  return (
    salon ?? {
      id: 1,
      address: "",
      directions: "",
      closedDates: [],
      bookingApproval: false,
    }
  );
}

/** C1: a live stylist, their visible services in order, and the salon. Null if missing or draft. */
export async function getStylistPage({ db }: BookingDeps, slug: string) {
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
  deps: BookingDeps,
  slug: string,
  serviceId: string,
) {
  const page = await getStylistPage(deps, slug);
  const service = page?.services.find((x) => x.id === serviceId);
  return page && service ? { ...page, service } : null;
}

type DayQuery = {
  stylistId: string;
  service: {
    durationMin: number;
    gapStartMin: number | null;
    gapLengthMin: number | null;
  };
  from: IsoDate;
  to: IsoDate;
  /** Leave this booking's own blocks out (reschedule). */
  excludeBookingId?: string;
};

/** Everything `availability()` needs for a stylist and date range, read from DB and calendar. */
async function loadInput(deps: BookingDeps, q: DayQuery) {
  const { db, calendar, now } = deps;
  const start = wallToUtc(q.from, "00:00");
  const end = wallToUtc(addDays(q.to, 1), "00:00");
  const range = sql`tstzrange(${start.toISOString()}::timestamptz, ${end.toISOString()}::timestamptz)`;

  const [workingHours, timeOff, salon, blocks, busy] = await Promise.all([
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
    db
      .select({ during: s.bookingBlock.during })
      .from(s.bookingBlock)
      .where(
        and(
          eq(s.bookingBlock.stylistId, q.stylistId),
          sql`${s.bookingBlock.during} && ${range}`,
          q.excludeBookingId
            ? ne(s.bookingBlock.bookingId, q.excludeBookingId)
            : undefined,
        ),
      ),
    // A booking page must still work when Google is down: fall back to no busy time.
    calendar.getBusy(q.stylistId, start, end).catch((): Interval[] => []),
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
    bookingBlocks: blocks.map((b) => b.during),
    busy,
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
    new Date(now.getTime() + bookingRules.HORIZON_WEEKS * 7 * 24 * HOUR - 1),
  );
}

export async function assertOffered(
  deps: BookingDeps,
  q: Omit<DayQuery, "from" | "to">,
  startsAt: Date,
) {
  const day = dateIn(startsAt);
  const input = await loadInput(deps, { ...q, from: day, to: day });
  if (!isStartOffered(input, startsAt)) throw new BookingError("not_offered");
}

/** Change and cancel close `CHANGE_CUTOFF_HOURS` before the start. */
export function changeCutoff(startsAt: Date): Date {
  return new Date(startsAt.getTime() - bookingRules.CHANGE_CUTOFF_HOURS * HOUR);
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
  parts: Interval[],
) {
  await tx.insert(s.bookingBlock).values(
    parts.map((during) => ({
      bookingId: booking.id,
      stylistId: booking.stylistId,
      during,
    })),
  );
}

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

/** C3 → C4: book online. Pending if salon approval is on (OPEN OQ-01), else confirmed. */
export async function createOnlineBooking(
  deps: BookingDeps,
  args: {
    slug: string;
    serviceId: string;
    startsAt: Date;
    details: DetailsInput;
  },
) {
  const details = detailsSchema.parse(args.details);
  const found = await getStylistService(deps, args.slug, args.serviceId);
  if (!found) throw new BookingError("not_found");
  const { stylist, service, salon } = found;

  await assertOffered(deps, { stylistId: stylist.id, service }, args.startsAt);
  const parts = busyParts(args.startsAt, service);
  const pending = salon.bookingApproval;

  return guardRace(() =>
    deps.db.transaction(async (tx) => {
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
          endsAt: parts[parts.length - 1].end,
          status: pending ? "pending" : "confirmed",
          pendingExpiresAt: pending
            ? new Date(
                deps.now.getTime() + bookingRules.PENDING_HOLD_HOURS * HOUR,
              )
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

/** C-07: move to a new time. Old blocks go and new ones come in one transaction. Returns the old start too. */
export async function rescheduleBooking(
  deps: BookingDeps,
  args: { token: string; startsAt: Date },
) {
  const { booking, service } = await openBooking(deps, args.token);
  await assertOffered(
    deps,
    { stylistId: booking.stylistId, service, excludeBookingId: booking.id },
    args.startsAt,
  );
  const parts = busyParts(args.startsAt, service);

  return guardRace(() =>
    deps.db.transaction(async (tx) => {
      await tx
        .delete(s.bookingBlock)
        .where(eq(s.bookingBlock.bookingId, booking.id));
      await insertBlocks(tx, booking, parts);
      const [moved] = await tx
        .update(s.booking)
        .set({
          startsAt: args.startsAt,
          endsAt: parts[parts.length - 1].end,
          gcalSync: "pending",
          reminderSentAt: null,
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
