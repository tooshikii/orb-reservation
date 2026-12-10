import { expect, test } from "@playwright/test";

test("calendar-sync job needs the cron secret", async ({ request }) => {
  expect((await request.get("/api/jobs/calendar-sync")).status()).toBe(401);
  const res = await request.get("/api/jobs/calendar-sync", {
    headers: { authorization: "Bearer e2e-cron-secret" },
  });
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ failed: 0 });
});
