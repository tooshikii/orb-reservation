import { expect, test } from "@playwright/test";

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
