import type { Interval } from "@/domain/availability/types";
import { CalendarAuthError, CalendarNotConnectedError } from "./errors";
import type { CalendarBooking, CalendarPort } from "./port";

const API = "https://www.googleapis.com/calendar/v3";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const BUSY_TTL_MS = 5 * 60_000;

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
  private busy = new Map<string, { at: number; value: Interval[] }>();
  private now: () => number;

  constructor(private opts: GoogleCalendarOptions) {
    this.now = opts.now ?? Date.now;
  }

  async getBusy(stylistId: string, from: Date, to: Date) {
    const st = await this.opts.stylist(stylistId);
    if (!st) return [];
    const key = `${stylistId}|${from.toISOString()}|${to.toISOString()}`;
    const hit = this.busy.get(key);
    if (hit && this.now() - hit.at <= BUSY_TTL_MS) return hit.value;

    const res = await this.call(stylistId, st, "POST", "/freeBusy", {
      timeMin: from.toISOString(),
      timeMax: to.toISOString(),
      items: [{ id: st.calendarId }],
    });
    const cal = (await res.json()).calendars?.[st.calendarId];
    if (!cal || cal.errors?.length)
      throw new Error(`freeBusy failed: ${JSON.stringify(cal?.errors)}`);
    const value: Interval[] = cal.busy.map(
      (b: { start: string; end: string }) => ({
        start: new Date(b.start),
        end: new Date(b.end),
      }),
    );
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
      transparency: "transparent",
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

  async listBookingIds(stylistId: string, from: Date, to: Date) {
    const st = await this.connected(stylistId);
    const ids: string[] = [];
    let pageToken: string | undefined;
    do {
      const q = new URLSearchParams({
        timeMin: from.toISOString(),
        timeMax: to.toISOString(),
        singleEvents: "true",
        maxResults: "2500",
        // No "has property" filter exists in the API; filter client-side below.
        fields:
          "items(status,extendedProperties/private/orbBookingId),nextPageToken",
      });
      if (pageToken) q.set("pageToken", pageToken);
      const res = await this.call(
        stylistId,
        st,
        "GET",
        `/calendars/${enc(st.calendarId)}/events?${q}`,
      );
      const page = await res.json();
      for (const e of page.items ?? []) {
        const id = e.extendedProperties?.private?.orbBookingId;
        if (id && e.status !== "cancelled") ids.push(id);
      }
      pageToken = page.nextPageToken;
    } while (pageToken);
    return ids;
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
