import { expect, type Page } from "@playwright/test";

/** Signs in an existing user with the test-only login. */
export async function login(page: Page, email: string) {
  const res = await page.request.post("/api/test-login", { data: { email } });
  expect(res.status()).toBe(204);
}
