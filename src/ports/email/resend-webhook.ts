/**
 * Resend webhooks (signed the Svix way). Turns a request into an app event; business code never sees Resend's shape.
 * Signature: base64 HMAC-SHA256 of `{svix-id}.{svix-timestamp}.{body}`, key = secret after `whsec_`.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

/** An email to `to` bounced. */
export type BounceEvent = { type: "bounced"; to: string[]; at: Date };
export type WebhookResult =
  | { ok: false; reason: "no_secret" | "bad_signature" | "stale" }
  | { ok: true; event: BounceEvent | null };

/** How far the timestamp may drift from now. */
const TOLERANCE_MS = 5 * 60_000;

export function signResendWebhook(
  secret: string,
  id: string,
  timestamp: number,
  body: string,
): string {
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const mac = createHmac("sha256", key)
    .update(`${id}.${timestamp}.${body}`)
    .digest("base64");
  return `v1,${mac}`;
}

function signatureMatches(want: string, header: string) {
  const w = Buffer.from(want);
  return header.split(" ").some((sig) => {
    const g = Buffer.from(sig);
    return g.length === w.length && timingSafeEqual(g, w);
  });
}

/** Verifies and parses one webhook. Events other than `email.bounced` give `event: null`. */
export function parseResendWebhook(
  headers: Headers,
  body: string,
  secret: string | undefined,
  now: Date,
): WebhookResult {
  if (!secret) return { ok: false, reason: "no_secret" };
  const id = headers.get("svix-id") ?? "";
  const ts = Number(headers.get("svix-timestamp"));
  const sig = headers.get("svix-signature") ?? "";
  if (!id || !Number.isFinite(ts) || !sig)
    return { ok: false, reason: "bad_signature" };
  if (!signatureMatches(signResendWebhook(secret, id, ts, body), sig))
    return { ok: false, reason: "bad_signature" };
  if (Math.abs(now.getTime() - ts * 1000) > TOLERANCE_MS)
    return { ok: false, reason: "stale" };

  let payload: {
    type?: string;
    created_at?: string;
    data?: { to?: string[] | string };
  };
  try {
    payload = JSON.parse(body);
  } catch {
    return { ok: true, event: null };
  }
  if (payload.type !== "email.bounced") return { ok: true, event: null };
  const to = payload.data?.to;
  return {
    ok: true,
    event: {
      type: "bounced",
      to: (Array.isArray(to) ? to : to ? [to] : []).map((a) => a.toLowerCase()),
      at: payload.created_at ? new Date(payload.created_at) : now,
    },
  };
}
