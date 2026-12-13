import { expect, test } from "@playwright/test";

test("stylist signs in with the dev-login button and lands on /me", async ({
  page,
}) => {
  await page.goto("/me");
  await expect(page).toHaveURL(/\/sign-in/);

  await page.getByRole("button", { name: "Sign in as Sei" }).click();
  await expect(page.getByRole("heading", { name: "Hi +SEI" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
});

test("admin signs in with the dev-login button and lands on /admin", async ({
  page,
}) => {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in as admin" }).click();
  await expect(page).toHaveURL(/\/admin/);
});

test("test login API signs in a seeded user", async ({ page }) => {
  const res = await page.request.post("/api/test-login", {
    data: { email: "sei@orb.test" },
  });
  expect(res.status()).toBe(204);
  await page.goto("/me");
  await expect(page.getByRole("heading", { name: "Hi +SEI" })).toBeVisible();
});

test("test login refuses an unknown email", async ({ request }) => {
  const res = await request.post("/api/test-login", {
    data: { email: "nobody@orb.test" },
  });
  expect(res.status()).toBe(404);
});
