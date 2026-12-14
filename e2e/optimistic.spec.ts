import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { workingDayAhead } from "./dates";
import { login } from "./login";

/** Resolves when the next server action POST has answered. */
const actionDone = (page: Page) =>
  page.waitForResponse((r) => r.request().method() === "POST");

/** Test-only faults (src/server/test-faults.ts). */
async function setCookie(
  context: BrowserContext,
  page: Page,
  name: string,
  value: string,
) {
  const { hostname } = new URL(page.url());
  await context.addCookies([{ name, value, domain: hostname, path: "/" }]);
}

test.beforeEach(async ({ page }) => {
  await login(page, "sei@orb.test");
});

test("S2 hide switch flips at once; forced failure rolls back with a toast; Try again works", async ({
  page,
  context,
}) => {
  await page.goto("/me/services");
  await page.waitForLoadState("networkidle"); // hydrated: clicks are handled
  const row = page.getByRole("listitem").filter({ hasText: /^Cut/ });
  const sw = row.getByRole("switch");
  await expect(sw).toHaveAttribute("aria-checked", "true");

  await setCookie(context, page, "e2e-action-delay", "1500");
  await setCookie(context, page, "e2e-fail", "setServiceHidden");
  await sw.click();
  // Instant UI, no waiting for the server.
  await expect(sw).toHaveAttribute("aria-checked", "false", { timeout: 300 });

  const toast = page.getByRole("alert").filter({ hasText: "Couldn't hide" });
  await expect(toast).toBeVisible({ timeout: 5000 });
  await expect(toast).toContainText("It's back as it was.");
  await expect(sw).toHaveAttribute("aria-checked", "true");

  await setCookie(context, page, "e2e-action-delay", "0");
  const retried = actionDone(page);
  await toast.getByRole("button", { name: "Try again" }).click();
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await expect(toast).toHaveCount(0);
  await retried;
  await page.reload();
  await expect(
    page.getByRole("listitem").filter({ hasText: /^Cut/ }).getByRole("switch"),
  ).toHaveAttribute("aria-checked", "false");

  // Show it again for the other tests.
  await page.waitForLoadState("networkidle");
  const shown = actionDone(page);
  await page
    .getByRole("listitem")
    .filter({ hasText: /^Cut/ })
    .getByRole("switch")
    .click();
  await shown;
  await page.reload();
  await expect(
    page.getByRole("listitem").filter({ hasText: /^Cut/ }).getByRole("switch"),
  ).toHaveAttribute("aria-checked", "true");
});

test("S5 add with forced failure: item shows at once, then the form reopens with what was typed", async ({
  page,
  context,
}) => {
  const day = workingDayAhead(52);
  await page.goto("/me/time-off");
  await setCookie(context, page, "e2e-action-delay", "1000");
  await setCookie(context, page, "e2e-fail", "addTimeOff");
  await page.getByLabel("From", { exact: true }).fill(day);
  await page.getByLabel("To", { exact: true }).fill(day);
  await page.getByLabel(/Private note/).fill("E2E optimistic");
  await page.getByRole("button", { name: /^Add/ }).click();

  const row = page.getByRole("listitem").filter({ hasText: "E2E optimistic" });
  await expect(row).toBeVisible({ timeout: 300 });
  await expect(row).toContainText("Saving…");

  await expect(
    page.getByRole("alert").filter({ hasText: "Couldn't add" }),
  ).toBeVisible({ timeout: 5000 });
  await expect(row).toHaveCount(0);
  await expect(page.getByLabel(/Private note/)).toHaveValue("E2E optimistic");
  await expect(page.getByLabel("From", { exact: true })).toHaveValue(day);
  await setCookie(context, page, "e2e-action-delay", "0");
});

test("S3 save goes back to S2 at once with the new values", async ({
  page,
  context,
}) => {
  await page.goto("/me/services");
  await page
    .getByRole("listitem")
    .filter({ hasText: /^Cut/ })
    .getByRole("link")
    .click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Cut");
  await setCookie(context, page, "e2e-action-delay", "1500");
  await page.getByLabel("Price (€)").fill("61");
  await page.getByRole("button", { name: /Save/ }).click();
  await expect(page).toHaveURL(/\/me\/services$/, { timeout: 1000 });
  await expect(
    page.getByRole("listitem").filter({ hasText: /^Cut/ }),
  ).toContainText("61", { timeout: 1000 });
  await setCookie(context, page, "e2e-action-delay", "0");
});

test("O5 approval switch flips at once; Saving… shows only after 1 s", async ({
  page,
  context,
}) => {
  await login(page, "admin@orb.test");
  await page.goto("/admin");
  await setCookie(context, page, "e2e-action-delay", "2000");
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByText(/On: new online bookings wait/)).toBeVisible({
    timeout: 500,
  });
  const tag = page.getByText("Saving…");
  await expect(tag).toBeHidden();
  await expect(tag).toBeVisible({ timeout: 1500 });
  await expect(tag).toBeHidden({ timeout: 3000 });
  await setCookie(context, page, "e2e-action-delay", "0");
  await page.getByRole("button", { name: "Turn off" }).click();
  await expect(page.getByText("Off: bookings are instant.")).toBeVisible();
});
