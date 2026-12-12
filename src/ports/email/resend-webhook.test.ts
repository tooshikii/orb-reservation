import { describe, expect, it } from "vitest";
import { parseResendWebhook, signResendWebhook } from "./resend-webhook";

const SECRET = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw";
const NOW = new Date("2027-03-01T09:00:00Z");
const ts = NOW.getTime() / 1000;

const signed = (body: string, at = ts, secret = SECRET) =>
  new Headers({
    "svix-id": "msg_1",
    "svix-timestamp": String(at),
    "svix-signature": signResendWebhook(secret, "msg_1", at, body),
  });

const bounce = JSON.stringify({
  type: "email.bounced",
  created_at: "2027-03-01T08:59:00.000Z",
  data: { email_id: "e1", to: ["Lena@Example.com"], subject: "Booked" },
});

describe("parseResendWebhook", () => {
  it("matches the Svix reference signature", () => {
    expect(
      signResendWebhook(
        SECRET,
        "msg_p5jXN8AQM9LWM0D4loKWxJek",
        1614265330,
        '{"test": 2432232314}',
      ),
    ).toBe("v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=");
  });

  it("reads a signed bounce", () => {
    expect(parseResendWebhook(signed(bounce), bounce, SECRET, NOW)).toEqual({
      ok: true,
      event: {
        type: "bounced",
        to: ["lena@example.com"],
        at: new Date("2027-03-01T08:59:00.000Z"),
      },
    });
  });

  it("accepts any of several signatures (secret rotation)", () => {
    const h = signed(bounce);
    h.set("svix-signature", `v1,old= ${h.get("svix-signature")}`);
    expect(parseResendWebhook(h, bounce, SECRET, NOW).ok).toBe(true);
  });

  it("refuses a bad signature, a stale one, or no secret", () => {
    const other = "whsec_b3RoZXItc2VjcmV0LW90aGVyLXNlY3JldA==";
    expect(
      parseResendWebhook(signed(bounce, ts, other), bounce, SECRET, NOW),
    ).toEqual({ ok: false, reason: "bad_signature" });
    expect(
      parseResendWebhook(signed(bounce), `${bounce} `, SECRET, NOW),
    ).toEqual({ ok: false, reason: "bad_signature" });
    expect(
      parseResendWebhook(signed(bounce, ts - 600), bounce, SECRET, NOW),
    ).toEqual({ ok: false, reason: "stale" });
    expect(parseResendWebhook(signed(bounce), bounce, undefined, NOW)).toEqual({
      ok: false,
      reason: "no_secret",
    });
  });

  it("ignores other events", () => {
    const body = JSON.stringify({
      type: "email.delivered",
      data: { to: ["a@b.c"] },
    });
    expect(parseResendWebhook(signed(body), body, SECRET, NOW)).toEqual({
      ok: true,
      event: null,
    });
  });
});
