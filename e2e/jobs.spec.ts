import { expect, test } from "@playwright/test";
import { E2E_WEBHOOK_SECRET } from "../playwright.config";
import { signResendWebhook } from "../src/ports/email/resend-webhook";

const auth = { authorization: "Bearer e2e-cron-secret" };

test("calendar-sync job needs the cron secret", async ({ request }) => {
  expect((await request.get("/api/jobs/calendar-sync")).status()).toBe(401);
  const res = await request.get("/api/jobs/calendar-sync", { headers: auth });
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ failed: 0 });
});

test("reminders job needs the cron secret", async ({ request }) => {
  expect((await request.get("/api/jobs/reminders")).status()).toBe(401);
  const res = await request.get("/api/jobs/reminders", { headers: auth });
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ failed: 0 });
});

test("Resend bounce webhook needs a valid signature and flags the bookings once", async ({
  request,
}) => {
  const body = JSON.stringify({
    type: "email.bounced",
    created_at: new Date().toISOString(),
    data: { email_id: "e2e", to: ["mia@example.com"] },
  });
  const post = (signature: string) => {
    const ts = Math.floor(Date.now() / 1000);
    return request.post("/api/webhooks/resend", {
      data: body,
      headers: {
        "content-type": "application/json",
        "svix-id": "msg_e2e",
        "svix-timestamp": String(ts),
        "svix-signature":
          signature ||
          signResendWebhook(E2E_WEBHOOK_SECRET, "msg_e2e", ts, body),
      },
    });
  };
  expect((await post("v1,bad=")).status()).toBe(401);
  const first = await post("");
  expect(first.status()).toBe(200);
  expect((await first.json()).flagged).toBeGreaterThan(0);
  expect(await (await post("")).json()).toEqual({ flagged: 0 });
});
