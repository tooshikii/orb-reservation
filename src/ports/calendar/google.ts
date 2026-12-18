import { wallToUtc } from "@/domain/time";
import { CalendarAuthError, CalendarNotConnectedError } from "./errors";
import type {
  AppEvent,
  BusyEvent,
  CalendarBooking,
  CalendarPort,
} from "./port";

const API = "https://www.googleapis.com/calendar/v3";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const BUSY_TTL_MS = 5 * 60_000;

/** Never titles or descriptions (integrations.md). */
const BUSY_FIELDS =
  "items(id,start,end,status,transparency,attendees(self,responseStatus),extendedProperties/private/orbBookingId),nextPageToken";
const APP_FIELDS =
  "items(status,start,end,extendedProperties/private/orbBookingId),nextPageToken";

type GoogleTime = { dateTime?: string; date?: string };
type GoogleEvent = {
  status?: string;
  transparency?: string;
  start?: GoogleTime;
  end?: GoogleTime;
  attendees?: { self?: boolean; responseStatus?: string }[];
  extendedProperties?: { private?: { orbBookingId?: string } };
};

/** All-day events carry a date: they run from Berlin midnight to Berlin midnight. */
const toDate = (t: GoogleTime | undefined): Date | null =>
  t?.dateTime
    ? new Date(t.dateTime)
    : t?.date
      ? wallToUtc(t.date, "00:00")
      : null;

/** An event's start, end and app booking id; null without times. */
function times(e: GoogleEvent) {
  const start = toDate(e.start);
  const end = toDate(e.end);
  if (!start || !end) return null;
  return { start, end, bookingId: e.extendedProperties?.private?.orbBookingId };
}

/** Free, cancelled and declined events don't block. App events always count, whatever their transparency. */
function blocks(e: GoogleEvent): boolean {
  if (e.status === "cancelled") return false;
  if (e.extendedProperties?.private?.orbBookingId) return true;
  if (e.transparency === "transparent") return false;
  return !e.attendees?.some((a) => a.self && a.responseStatus === "declined");
}

/** What the adapter needs per stylist. `refreshToken` is plain text here. */
export type GoogleStylist = { calendarId: string; refreshToken: string };

export type GoogleCalendarOptions = {
  clientId: string;
  clientSecret: string;
  /** Null when the stylist has no calendar connected. */
  stylist(stylistId: string): Promise<GoogleStylist | null>;
  /** Called when Google refuses the refresh token. */
  onAuthError(stylistId: string): Promise<void>;
  now?: () => number;
};

/** Event id from the booking id: hex is valid base32hex, so retries hit the same event. */
export function googleEventId(bookingId: string): string {
  return bookingId.replaceAll("-", "").toLowerCase();
}

/** Google Calendar REST adapter. Spec: architecture/integrations.md. */
export class GoogleCalendar implements CalendarPort {
  private tokens = new Map<string, { token: string; expiresAt: number }>();
  private busy = new Map<string, { at: number; value: BusyEvent[] }>();
  private now: () => number;

  constructor(private opts: GoogleCalendarOptions) {
    this.now = opts.now ?? Date.now;
  }

  async getBusy(
    stylistId: string,
    from: Date,
    to: Date,
    opts: { fresh?: boolean } = {},
  ) {
    const st = await this.opts.stylist(stylistId);
    if (!st) return [];
    const key = `${stylistId}|${from.toISOString()}|${to.toISOString()}`;
    const hit = this.busy.get(key);
    if (!opts.fresh && hit && this.now() - hit.at <= BUSY_TTL_MS)
      return hit.value;

    const value: BusyEvent[] = [];
    for (const e of await this.listEvents(
      stylistId,
      st,
      from,
      to,
      BUSY_FIELDS,
    )) {
      const t = times(e);
      if (!t || !blocks(e)) continue;
      const { start, end, bookingId } = t;
      value.push(bookingId ? { start, end, bookingId } : { start, end });
    }
    this.busy.set(key, { at: this.now(), value });
    return value;
  }

  async upsertEvent(booking: CalendarBooking) {
    const st = await this.connected(booking.stylistId);
    const id = booking.gcalEventId ?? googleEventId(booking.id);
    const body = {
      id,
      status: "confirmed",
      summary: `${booking.pending ? "Pending: " : ""}${booking.title}`,
      description: booking.description,
      start: { dateTime: booking.startsAt.toISOString() },
      end: { dateTime: booking.endsAt.toISOString() },
      // Opaque: colleagues see the stylist as busy. The app knows its own events by orbBookingId.
      transparency: "opaque",
      extendedProperties: { private: { orbBookingId: booking.id } },
    };
    const path = `/calendars/${enc(st.calendarId)}/events`;
    // PUT also revives an event the stylist deleted in Google.
    const put = () =>
      this.call(
        booking.stylistId,
        st,
        "PUT",
        `${path}/${enc(id)}`,
        body,
        [404],
      );
    let res = await put();
    if (res.status === 404) {
      res = await this.call(booking.stylistId, st, "POST", path, body, [409]);
      if (res.status === 409) await put();
    }
    return id;
  }

  async deleteEvent(booking: CalendarBooking) {
    if (!booking.gcalEventId) return;
    const st = await this.connected(booking.stylistId);
    await this.call(
      booking.stylistId,
      st,
      "DELETE",
      `/calendars/${enc(st.calendarId)}/events/${enc(booking.gcalEventId)}`,
      undefined,
      [404, 410],
    );
  }

  async listAppEvents(stylistId: string, from: Date, to: Date) {
    const st = await this.connected(stylistId);
    const out: AppEvent[] = [];
    for (const e of await this.listEvents(
      stylistId,
      st,
      from,
      to,
      APP_FIELDS,
    )) {
      const t = times(e);
      if (t?.bookingId && e.status !== "cancelled")
        out.push({ bookingId: t.bookingId, start: t.start, end: t.end });
    }
    return out;
  }

  /**
   * `events.list` over the range, all pages. There is no "has property" filter in the API
   * (a bare `privateExtendedProperty` name is a 400), so callers filter client-side.
   */
  private async listEvents(
    stylistId: string,
    st: GoogleStylist,
    from: Date,
    to: Date,
    fields: string,
  ): Promise<GoogleEvent[]> {
    const items: GoogleEvent[] = [];
    let pageToken: string | undefined;
    do {
      const q = new URLSearchParams({
        timeMin: from.toISOString(),
        timeMax: to.toISOString(),
        singleEvents: "true",
        maxResults: "2500",
        fields,
      });
      if (pageToken) q.set("pageToken", pageToken);
      const res = await this.call(
        stylistId,
        st,
        "GET",
        `/calendars/${enc(st.calendarId)}/events?${q}`,
      );
      const page = await res.json();
      items.push(...(page.items ?? []));
      pageToken = page.nextPageToken;
    } while (pageToken);
    return items;
  }

  private async connected(stylistId: string) {
    const st = await this.opts.stylist(stylistId);
    if (!st) throw new CalendarNotConnectedError(stylistId);
    return st;
  }

  /** Authorised call. Retries once on 401 with a fresh token. `ok` lists extra accepted statuses. */
  private async call(
    stylistId: string,
    st: GoogleStylist,
    method: string,
    path: string,
    body?: unknown,
    ok: number[] = [],
  ): Promise<Response> {
    for (const retry of [false, true]) {
      const token = await this.accessToken(stylistId, st, retry);
      const res = await fetch(`${API}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${token}`,
          ...(body ? { "content-type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (res.ok || ok.includes(res.status)) return res;
      if (res.status === 401 && !retry) continue;
      if (res.status === 401) {
        await this.opts.onAuthError(stylistId);
        throw new CalendarAuthError(stylistId);
      }
      const detail = (await res.text().catch(() => "")).slice(0, 500);
      throw new Error(
        `Google ${method} ${path.split("?")[0]}: ${res.status}${detail ? ` ${detail}` : ""}`,
      );
    }
    throw new Error("unreachable");
  }

  private async accessToken(
    stylistId: string,
    st: GoogleStylist,
    fresh: boolean,
  ) {
    const cached = this.tokens.get(stylistId);
    if (!fresh && cached && cached.expiresAt > this.now()) return cached.token;
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: st.refreshToken,
        client_id: this.opts.clientId,
        client_secret: this.opts.clientSecret,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      if (err.error === "invalid_grant") {
        this.tokens.delete(stylistId);
        await this.opts.onAuthError(stylistId);
        throw new CalendarAuthError(stylistId);
      }
      throw new Error(`Google token refresh: ${res.status}`);
    }
    const { access_token, expires_in } = await res.json();
    // Renew a minute early.
    this.tokens.set(stylistId, {
      token: access_token,
      expiresAt: this.now() + (expires_in - 60) * 1000,
    });
    return access_token as string;
  }
}

const enc = encodeURIComponent;
