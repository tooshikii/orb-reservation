import { expect, test } from "@playwright/test";
import { addDays, dateIn } from "../src/domain/time";
import { mailpitInbox } from "../src/ports/email/testing/mailpit";
import { login } from "./login";

test.beforeEach(async ({ page }) => {
  await login(page, "admin@orb.test");
});

test("A1: list, invite, salon, closed day, approval switch", async ({
  page,
}) => {
  // An admin without a stylist row lands on /admin.
  await page.goto("/me");
  await expect(page).toHaveURL(/\/admin$/);
  const sei = page.getByRole("listitem", { name: "Sei" });
  await expect(sei).toContainText("live");
  await expect(sei).toContainText("3 services · hours set");

  const email = `kai-${Date.now()}@example.com`;
  const slug = `kai-${Date.now().toString(36)}`;
  await page.getByLabel("Name", { exact: true }).fill("Kai");
  await page.getByLabel("Google email").fill(email);
  await page.getByLabel(/Page name/).fill("admin");
  await page.getByRole("button", { name: "Invite" }).click();
  await expect(page.getByText(/not a reserved name/)).toBeVisible();
  await page.getByLabel(/Page name/).fill(slug);
  await page.getByRole("button", { name: "Invite" }).click();
  await expect(
    page.getByText("Invited. We emailed Kai a sign-in link."),
  ).toBeVisible();
  await expect(page.getByRole("listitem", { name: "Kai" })).toContainText(
    "draft",
  );
  await expect
    .poll(async () => (await mailpitInbox(email)).length, { timeout: 15_000 })
    .toBe(1);

  const address = await page.getByLabel("Address").inputValue();
  await page.getByLabel("Address").fill(address);
  await page.getByRole("button", { name: "Save salon" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  const day = addDays(dateIn(new Date()), 200);
  await page.getByLabel("Day", { exact: true }).fill(day);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const remove = page.getByRole("button", { name: /^Remove / });
  await expect(remove).toHaveCount(1);
  await remove.click();
  await expect(page.getByText("No closed days.")).toBeVisible();

  await expect(page.getByText("Book at least 12 h ahead")).toBeVisible();
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByText(/On: new online bookings wait/)).toBeVisible();
  await page.getByRole("button", { name: "Turn off" }).click();
  await expect(page.getByText("Off: bookings are instant.")).toBeVisible();

  // The invited stylist signs in and sees their (draft) home.
  await login(page, email);
  await page.goto("/me");
  await expect(page.getByRole("heading", { name: "Hi +KAI" })).toBeVisible();
  await expect(page.getByText(/booking page is hidden/)).toBeVisible();
});
