/** In-memory stand-in for the Google OAuth + Calendar HTTP API, served through MSW. Tests only. */
import { HttpResponse, http } from "msw";

export type StoredEvent = {
  id: string;
  calendarId: string;
  status: "confirmed" | "cancelled";
  summary: string;
  description: string;
  start: { dateTime: string };
  end: { dateTime: string };
  transparency?: string;
  extendedProperties?: { private?: Record<string, string> };
};

const BASE = "https://www.googleapis.com/calendar/v3";
export const TOKEN_URL = "https://oauth2.googleapis.com/token";

export function fakeGoogleApi() {
  const state = {
    events: new Map<string, StoredEvent>(),
    busy: new Map<string, { start: string; end: string }[]>(),
    /** Refresh tokens Google accepts. Others get `invalid_grant`. */
    validRefreshTokens: new Set<string>(),
    /** When set, every Calendar call answers with this status. */
    failWith: null as number | null,
    calls: [] as string[],
    issued: 0,
  };
  const accessTokens = new Set<string>();
  const key = (cal: string, id: string) => `${cal}/${id}`;

  const authorized = (req: Request) => {
    const t = req.headers.get("authorization")?.replace("Bearer ", "");
    return t !== undefined && accessTokens.has(t);
  };
  const guard = (req: Request) => {
    state.calls.push(`${req.method} ${new URL(req.url).pathname}`);
    if (state.failWith)
      return HttpResponse.json(
        { error: { code: state.failWith, message: "fake failure" } },
        { status: state.failWith },
      );
    if (!authorized(req)) return HttpResponse.json({}, { status: 401 });
    return null;
  };

  const handlers = [
    http.post(TOKEN_URL, async ({ request }) => {
      const form = new URLSearchParams(await request.text());
      const rt = form.get("refresh_token") ?? "";
      if (!state.validRefreshTokens.has(rt))
        return HttpResponse.json({ error: "invalid_grant" }, { status: 400 });
      const token = `at-${++state.issued}`;
      accessTokens.add(token);
      return HttpResponse.json({ access_token: token, expires_in: 3599 });
    }),

    http.put(
      `${BASE}/calendars/:cal/events/:id`,
      async ({ request, params }) => {
        const fail = guard(request);
        if (fail) return fail;
        const k = key(String(params.cal), String(params.id));
        if (!state.events.has(k)) return HttpResponse.json({}, { status: 404 });
        const body = (await request.json()) as StoredEvent;
        const ev = {
          ...body,
          id: String(params.id),
          calendarId: String(params.cal),
        };
        state.events.set(k, ev);
        return HttpResponse.json(ev);
      },
    ),

    http.post(`${BASE}/calendars/:cal/events`, async ({ request, params }) => {
      const fail = guard(request);
      if (fail) return fail;
      const body = (await request.json()) as StoredEvent;
      const k = key(String(params.cal), body.id);
      if (state.events.has(k)) return HttpResponse.json({}, { status: 409 });
      const ev: StoredEvent = {
        ...body,
        status: body.status ?? "confirmed",
        calendarId: String(params.cal),
      };
      state.events.set(k, ev);
      return HttpResponse.json(ev);
    }),

    http.delete(`${BASE}/calendars/:cal/events/:id`, ({ request, params }) => {
      const fail = guard(request);
      if (fail) return fail;
      const k = key(String(params.cal), String(params.id));
      const ev = state.events.get(k);
      if (!ev) return HttpResponse.json({}, { status: 404 });
      if (ev.status === "cancelled")
        return HttpResponse.json({}, { status: 410 });
      ev.status = "cancelled";
      return new HttpResponse(null, { status: 204 });
    }),

    http.get(`${BASE}/calendars/:cal/events`, ({ request, params }) => {
      const fail = guard(request);
      if (fail) return fail;
      const url = new URL(request.url);
      const filter = url.searchParams.get("privateExtendedProperty");
      // Real Google rejects a bare property name: it must be `name=value`.
      if (filter !== null && !filter.includes("="))
        return HttpResponse.json(
          { error: { code: 400, message: "Invalid privateExtendedProperty" } },
          { status: 400 },
        );
      const timeMin = url.searchParams.get("timeMin") ?? "";
      const timeMax = url.searchParams.get("timeMax") ?? "";
      const items = [...state.events.values()].filter(
        (e) =>
          e.calendarId === params.cal &&
          e.status !== "cancelled" &&
          e.end.dateTime > timeMin &&
          e.start.dateTime < timeMax &&
          (!filter ||
            e.extendedProperties?.private?.[filter.split("=")[0]] ===
              filter.split("=").slice(1).join("=")),
      );
      return HttpResponse.json({ items });
    }),

    http.post(`${BASE}/freeBusy`, async ({ request }) => {
      const fail = guard(request);
      if (fail) return fail;
      const body = (await request.json()) as {
        timeMin: string;
        timeMax: string;
        items: { id: string }[];
      };
      const calendars: Record<
        string,
        { busy: { start: string; end: string }[] }
      > = {};
      for (const { id } of body.items)
        calendars[id] = {
          busy: (state.busy.get(id) ?? []).filter(
            (b) => b.end > body.timeMin && b.start < body.timeMax,
          ),
        };
      return HttpResponse.json({ calendars });
    }),
  ];

  return { state, handlers };
}
