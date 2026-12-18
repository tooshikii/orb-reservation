/**
 * Bookings the stylist adds, moves or cancels (S6, S-08). Every call is scoped to `stylistId`.
 * Same slot rules as clients, except "squeeze in": only the DB overlap guard applies (availability.md).
 * No change cut-off for the stylist. Writes set gcal_sync = pending; actions sync and email after.
 */
import { and, eq } from "drizzle-orm";
import * as s from "@/db/schema";
import { busyParts, endOf } from "@/domain/availability/busy-parts";
import {
  newManageCode,
  normalizeManageCode,
} from "@/domain/booking/manage-code";
import type { IsoDate } from "@/domain/time";
import type { DmBookingInput } from "@/server/stylist/schemas";
import {
  assertOffered,
  type BookingDeps,
  changeCutoff,
  getSalon,
  guardRace,
  insertBlocks,
  loadDays,
  MOVED_IN_APP,
  PRIVACY_NOTICE_VERSION,
  upsertClient,
} from "./bookings";
import { BookingError } from "./errors";

async function ownService({ db }: BookingDeps, stylistId: string, id: string) {
  const [service] = await db
    .select()
    .from(s.service)
    .where(and(eq(s.service.id, id), eq(s.service.stylistId, stylistId)));
  return service ?? null;
}

/** Free starts on one day for one of the stylist's services. Null if the service isn't theirs. */
export async function stylistDaySlots(
  deps: BookingDeps,
  stylistId: string,
  q: { serviceId: string; date: IsoDate; excludeBookingId?: string },
) {
  const service = await ownService(deps, stylistId, q.serviceId);
  if (!service) return null;
  const [day] = await loadDays(deps, {
    stylistId,
    service,
    from: q.date,
    to: q.date,
    excludeBookingId: q.excludeBookingId,
  });
  return day ?? { date: q.date, status: "off" as const, slots: [] };
}

/** S6: add a booking agreed in a DM. Always confirmed (approval never applies). */
export async function createStylistBooking(
  deps: BookingDeps,
  stylistId: string,
  input: DmBookingInput,
) {
  const service = await ownService(deps, stylistId, input.serviceId);
  if (!service) throw new BookingError("not_found");
  if (!input.squeeze)
    await assertOffered(deps, { stylistId, service }, input.startsAt);
  const parts = busyParts(input.startsAt, service);

  return guardRace(() =>
    deps.db.transaction(async (tx) => {
      const client = await upsertClient(
        tx,
        {
          name: input.name,
          email: input.email,
          instagramHandle: input.instagramHandle,
        },
        input.startsAt,
      );
      const [booking] = await tx
        .insert(s.booking)
        .values({
          stylistId,
          serviceId: service.id,
          clientId: client.id,
          serviceName: service.name,
          priceCents: service.priceCents,
          priceFrom: service.priceFrom,
          startsAt: input.startsAt,
          endsAt: endOf(parts),
          status: "confirmed",
          source: "stylist",
          // Any email on file gets later booking emails; the tick only sends the confirmation.
          contact: input.email ? "email" : "instagram",
          reminder: false,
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

/** A booking of this stylist by its manage code, or null. */
export async function getStylistBooking(
  { db }: BookingDeps,
  stylistId: string,
  code: string,
) {
  const token = normalizeManageCode(code);
  if (!token) return null;
  const [row] = await db
    .select({ booking: s.booking, service: s.service, client: s.client })
    .from(s.booking)
    .innerJoin(s.service, eq(s.service.id, s.booking.serviceId))
    .innerJoin(s.client, eq(s.client.id, s.booking.clientId))
    .where(
      and(eq(s.booking.manageToken, token), eq(s.booking.stylistId, stylistId)),
    );
  if (!row) return null;
  return {
    ...row,
    salon: await getSalon(db),
    cutoff: changeCutoff(row.booking.startsAt),
  };
}

async function openOwn(
  deps: BookingDeps,
  stylistId: string,
  bookingId: string,
) {
  const [row] = await deps.db
    .select({ booking: s.booking, service: s.service })
    .from(s.booking)
    .innerJoin(s.service, eq(s.service.id, s.booking.serviceId))
    .where(
      and(eq(s.booking.id, bookingId), eq(s.booking.stylistId, stylistId)),
    );
  if (!row) throw new BookingError("not_found");
  if (row.booking.status === "cancelled")
    throw new BookingError("already_cancelled");
  return row;
}

/** S-08: move any own booking. Keeps its status (a pending one stays pending); never needs approval. */
export async function moveBookingAsStylist(
  deps: BookingDeps,
  stylistId: string,
  args: { bookingId: string; startsAt: Date; squeeze: boolean },
) {
  const { booking, service } = await openOwn(deps, stylistId, args.bookingId);
  if (!args.squeeze)
    await assertOffered(
      deps,
      { stylistId, service, excludeBookingId: booking.id },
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
          endsAt: endOf(parts),
          ...MOVED_IN_APP,
        })
        .where(eq(s.booking.id, booking.id))
        .returning();
      return { ...moved, previousStartsAt: booking.startsAt };
    }),
  );
}

/** S-08: cancel any own booking (`cancel_reason = stylist`). Frees the slot at once. */
export async function cancelBookingAsStylist(
  deps: BookingDeps,
  stylistId: string,
  bookingId: string,
) {
  const { booking } = await openOwn(deps, stylistId, bookingId);
  return deps.db.transaction(async (tx) => {
    await tx
      .delete(s.bookingBlock)
      .where(eq(s.bookingBlock.bookingId, booking.id));
    const [cancelled] = await tx
      .update(s.booking)
      .set({
        status: "cancelled",
        cancelReason: "stylist",
        gcalSync: "pending",
      })
      .where(eq(s.booking.id, booking.id))
      .returning();
    return cancelled;
  });
}

/** S1 "Waiting for you": accept a pending booking. The client is told by `approved`. */
export async function acceptBooking(
  deps: BookingDeps,
  stylistId: string,
  bookingId: string,
) {
  const { booking } = await openOwn(deps, stylistId, bookingId);
  if (booking.status !== "pending") throw new BookingError("not_pending");
  const [accepted] = await deps.db
    .update(s.booking)
    .set({ status: "confirmed", pendingExpiresAt: null, gcalSync: "pending" })
    .where(and(eq(s.booking.id, bookingId), eq(s.booking.status, "pending")))
    .returning();
  if (!accepted) throw new BookingError("not_pending");
  return accepted;
}

/**
 * Ends a pending booking: `declined` by the stylist, or `expired` by the job. Frees its time.
 * Null if it was no longer pending (accepted or cancelled meanwhile).
 */
export async function endPending(
  db: BookingDeps["db"],
  bookingId: string,
  reason: "declined" | "expired",
) {
  return db.transaction(async (tx) => {
    const [ended] = await tx
      .update(s.booking)
      .set({
        status: "cancelled",
        cancelReason: reason,
        pendingExpiresAt: null,
        gcalSync: "pending",
      })
      .where(and(eq(s.booking.id, bookingId), eq(s.booking.status, "pending")))
      .returning();
    if (!ended) return null;
    await tx
      .delete(s.bookingBlock)
      .where(eq(s.bookingBlock.bookingId, bookingId));
    return ended;
  });
}

/** S1 "Waiting for you": decline a pending booking. */
export async function declineBooking(
  deps: BookingDeps,
  stylistId: string,
  bookingId: string,
) {
  await openOwn(deps, stylistId, bookingId);
  const declined = await endPending(deps.db, bookingId, "declined");
  if (!declined) throw new BookingError("not_pending");
  return declined;
}
