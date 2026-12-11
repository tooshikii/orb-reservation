import { and, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import {
  type CalendarPort,
  FakeCalendar,
  GoogleCalendar,
} from "@/ports/calendar";
import type { EmailPort } from "@/ports/email";
import { decryptToken } from "@/server/auth/token-crypto";
import { getEmail } from "@/server/email/driver";
import { markNeedsReconnect } from "@/server/email/reconnect";

/** Google adapter reading tokens from `stylist`. An auth error sets `needs_reconnect` and emails the stylist once. */
export function googleCalendar(
  db: Db,
  email: EmailPort,
  env = process.env,
): GoogleCalendar {
  return new GoogleCalendar({
    clientId: env.GOOGLE_CLIENT_ID ?? "",
    clientSecret: env.GOOGLE_CLIENT_SECRET ?? "",
    async stylist(id) {
      const [st] = await db
        .select({
          calendarId: s.stylist.googleCalendarId,
          token: s.stylist.googleRefreshToken,
        })
        .from(s.stylist)
        .where(
          and(eq(s.stylist.id, id), eq(s.stylist.calendarStatus, "connected")),
        );
      if (!st?.calendarId || !st.token) return null;
      return {
        calendarId: st.calendarId,
        refreshToken: decryptToken(st.token),
      };
    },
    async onAuthError(id) {
      await markNeedsReconnect({ db, email, now: new Date() }, id);
    },
  });
}

const g = globalThis as { __orbCalendar?: CalendarPort };

/** Calendar adapter picked by `CALENDAR_DRIVER` (`fake` default, `google`). One per process. */
export function getCalendar(db: Db): CalendarPort {
  if (g.__orbCalendar) return g.__orbCalendar;
  const driver = process.env.CALENDAR_DRIVER ?? "fake";
  if (driver === "fake") g.__orbCalendar = new FakeCalendar();
  else if (driver === "google")
    g.__orbCalendar = googleCalendar(db, getEmail());
  else
    throw new Error(
      `Unknown CALENDAR_DRIVER=${driver}. Use "fake" or "google".`,
    );
  return g.__orbCalendar;
}
