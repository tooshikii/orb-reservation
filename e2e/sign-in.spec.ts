import { expect, test } from "@playwright/test";

test("stylist signs in with the test login and lands on /me", async ({
  page,
}) => {
  await page.goto("/me");
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(
    page.getByRole("button", { name: /Sign in with Google/ }),
  ).toBeVisible();

  const res = await page.request.post("/api/test-login", {
    data: { email: "sei@orb.test" },
  });
  expect(res.status()).toBe(204);

  await page.goto("/me");
  await expect(
    page.getByRole("heading", { name: "Signed in as sei@orb.test" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
});

test("test login refuses an unknown email", async ({ request }) => {
  const res = await request.post("/api/test-login", {
    data: { email: "nobody@orb.test" },
  });
  expect(res.status()).toBe(404);
});
