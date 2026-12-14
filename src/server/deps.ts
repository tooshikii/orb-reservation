import { connection } from "next/server";
import { createDb, type Db } from "@/db/client";
import type { EmailPort } from "@/ports/email";
import type { BookingDeps } from "./booking/bookings";
import { getCalendar } from "./calendar/driver";
import { getEmail } from "./email/driver";
import { testDelay } from "./test-faults";

const g = globalThis as { __orbDb?: Db };

/** Shared DB pool (one per server process). */
export function db(): Db {
  g.__orbDb ??= createDb().db;
  return g.__orbDb;
}

export type AppDeps = BookingDeps & { email: EmailPort };

/** Request-time deps for pages, actions and jobs. Awaits `connection()` so `now` is per request. */
export async function getDeps(): Promise<AppDeps> {
  await connection();
  await testDelay();
  return {
    db: db(),
    calendar: getCalendar(db()),
    email: getEmail(),
    now: new Date(),
  };
}
