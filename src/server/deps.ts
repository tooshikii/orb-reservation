import { connection } from "next/server";
import { createDb, type Db } from "@/db/client";
import type { BookingDeps } from "./booking/bookings";
import { getCalendar } from "./calendar/driver";

const g = globalThis as { __orbDb?: Db };

/** Shared DB pool (one per server process). */
export function db(): Db {
  g.__orbDb ??= createDb().db;
  return g.__orbDb;
}

/** Request-time deps for pages and actions. Awaits `connection()` so `now` is per request. */
export async function getDeps(): Promise<BookingDeps> {
  await connection();
  return { db: db(), calendar: getCalendar(db()), now: new Date() };
}
