import { cacheLife, cacheTag, updateTag } from "next/cache";
import { db } from "../deps";
import { getStylistPage, getStylistService } from "./bookings";

/** One tag for everything C1–C3 read from the stylist, services and salon. */
const PUBLIC_TAG = "public-pages";

/**
 * C1 data, cached so the page shell (and the C2/C3 summary card) render without a DB wait.
 * Free times are never cached.
 */
export async function cachedStylistPage(slug: string) {
  "use cache";
  cacheTag(PUBLIC_TAG);
  cacheLife("hours");
  return getStylistPage({ db: db() }, slug);
}

/** C2/C3 summary card data: one visible service of a live stylist. */
export async function cachedStylistService(slug: string, serviceId: string) {
  "use cache";
  cacheTag(PUBLIC_TAG);
  cacheLife("hours");
  return getStylistService({ db: db() }, slug, serviceId);
}

/** Call from every staff action that changes a stylist, service or the salon. */
export function publicPagesChanged() {
  updateTag(PUBLIC_TAG);
}
