/** In-memory stand-in for the Resend HTTP API, served through MSW. Tests only. */
import { HttpResponse, http } from "msw";
import { RESEND_URL } from "../resend";

export type ResendPayload = {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
  attachments?: { filename: string; content: string; content_type: string }[];
};

export function fakeResendApi(apiKey = "re_test") {
  const state = {
    emails: [] as (ResendPayload & { id: string })[],
    byKey: new Map<string, string>(),
    /** When set, every call answers with this status. */
    failWith: null as number | null,
  };

  const handlers = [
    http.post(RESEND_URL, async ({ request }) => {
      if (state.failWith)
        return HttpResponse.json(
          { message: "fail" },
          { status: state.failWith },
        );
      if (request.headers.get("authorization") !== `Bearer ${apiKey}`)
        return HttpResponse.json({ message: "bad key" }, { status: 401 });
      const key = request.headers.get("idempotency-key");
      const seen = key && state.byKey.get(key);
      if (seen) return HttpResponse.json({ id: seen });
      const body = (await request.json()) as ResendPayload;
      const id = `re-${state.emails.length + 1}`;
      state.emails.push({ ...body, id });
      if (key) state.byKey.set(key, id);
      return HttpResponse.json({ id });
    }),
  ];

  const reset = () => {
    state.emails.length = 0;
    state.byKey.clear();
    state.failWith = null;
  };

  return { state, handlers, reset };
}
