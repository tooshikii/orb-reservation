/** S2/S3: a stylist's own services. Every query is scoped to `stylistId`. */
import { and, asc, eq, max } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import type { ServiceInput } from "./schemas";
import { refreshStatus } from "./status";

const own = (stylistId: string, id: string) =>
  and(eq(s.service.stylistId, stylistId), eq(s.service.id, id));

/** All services, hidden too, in booking-page order. */
export function listServices(db: Db, stylistId: string) {
  return db
    .select()
    .from(s.service)
    .where(eq(s.service.stylistId, stylistId))
    .orderBy(asc(s.service.sortOrder), asc(s.service.name));
}

export async function getService(db: Db, stylistId: string, id: string) {
  const [row] = await db.select().from(s.service).where(own(stylistId, id));
  return row ?? null;
}

/** Adds at the end of the list. */
export async function createService(
  db: Db,
  stylistId: string,
  input: ServiceInput,
) {
  const [{ last }] = await db
    .select({ last: max(s.service.sortOrder) })
    .from(s.service)
    .where(eq(s.service.stylistId, stylistId));
  const [row] = await db
    .insert(s.service)
    .values({ ...input, stylistId, sortOrder: (last ?? 0) + 1 })
    .returning();
  await refreshStatus(db, stylistId);
  return row;
}

/** Null if the service isn't this stylist's. Old bookings keep their copied name and price. */
export async function updateService(
  db: Db,
  stylistId: string,
  id: string,
  input: ServiceInput,
) {
  const [row] = await db
    .update(s.service)
    .set({
      name: input.name,
      description: input.description,
      priceCents: input.priceCents,
      priceFrom: input.priceFrom,
      durationMin: input.durationMin,
      gapStartMin: input.gapStartMin,
      gapLengthMin: input.gapLengthMin,
      hidden: input.hidden,
    })
    .where(own(stylistId, id))
    .returning();
  if (!row) return null;
  await refreshStatus(db, stylistId);
  return row;
}

/** S2 switch. False if the service isn't this stylist's. */
export async function setServiceHidden(
  db: Db,
  stylistId: string,
  id: string,
  hidden: boolean,
) {
  const [row] = await db
    .update(s.service)
    .set({ hidden })
    .where(own(stylistId, id))
    .returning({ id: s.service.id });
  if (!row) return false;
  await refreshStatus(db, stylistId);
  return true;
}

/** Swaps a service with its neighbour. Renumbers the list 1…n. */
export async function moveService(
  db: Db,
  stylistId: string,
  id: string,
  dir: "up" | "down",
) {
  await db.transaction(async (tx) => {
    const list = await tx
      .select({ id: s.service.id })
      .from(s.service)
      .where(eq(s.service.stylistId, stylistId))
      .orderBy(asc(s.service.sortOrder), asc(s.service.name));
    const i = list.findIndex((x) => x.id === id);
    const j = dir === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    for (const [n, x] of list.entries())
      await tx
        .update(s.service)
        .set({ sortOrder: n + 1 })
        .where(eq(s.service.id, x.id));
  });
}
