import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { addDays } from "../src/domain/time";
import { workingDayAhead } from "./dates";

/** Test-only server delay (src/server/test-faults.ts), per browser context. */
async function setDelay(context: BrowserContext, page: Page, ms: number) {
  const url = new URL(
    page.url() === "about:blank" ? "http://localhost" : page.url(),
  );
  await context.addCookies([
    {
      name: "e2e-delay",
      value: String(ms),
      domain: url.hostname,
      path: "/",
    },
  ]);
}

async function openC2(page: Page, day: string) {
  await page.goto(`/sei`);
  const href = await page
    .getByRole("link", { name: /^Cut/ })
    .getAttribute("href");
  await page.goto(`${href}?d=${day}&w=${day}`);
  await expect(
    page.getByRole("heading", { name: "Pick a time" }),
  ).toBeVisible();
}

const chip = (page: Page, day: string) =>
  page.locator(`nav a[href*="d=${day}"]`);

test("fast day change never shows the loader", async ({ page }) => {
  const day = workingDayAhead(3);
  await openC2(page, day);
  // Record whether any loader became visible (opacity > 0) during the change.
  await page.evaluate(() => {
    const w = window as unknown as { sawLoader: boolean };
    w.sawLoader = false;
    const tick = () => {
      for (const el of document.querySelectorAll(".orb-loader"))
        if (Number(getComputedStyle(el).opacity) > 0) w.sawLoader = true;
      requestAnimationFrame(tick);
    };
    tick();
  });
  const next = addDays(day, 1);
  await chip(page, next).click();
  await expect(page).toHaveURL(new RegExp(`d=${next}`));
  await expect(chip(page, next)).toHaveAttribute("aria-current", "date");
  expect(
    await page.evaluate(
      () => (window as unknown as { sawLoader: boolean }).sawLoader,
    ),
  ).toBe(false);
});

test("slow day change: chip moves at once, grid dims, loader shows, last tap wins", async ({
  page,
  context,
}) => {
  const day = workingDayAhead(3);
  await openC2(page, day);
  const b = addDays(day, 1);
  const c = addDays(day, 2);

  // B answers late, C answers early: the late answer for B must not win.
  await setDelay(context, page, 4000);
  await chip(page, b).click();
  await expect(chip(page, b)).toHaveAttribute("aria-current", "date");
  await expect(page.locator("[aria-busy=true]")).toBeVisible();
  await expect(page.getByText("Finding free times")).toBeVisible();

  await setDelay(context, page, 300);
  await chip(page, c).click();
  await expect(chip(page, c)).toHaveAttribute("aria-current", "date");

  await expect(page).toHaveURL(new RegExp(`d=${c}`));
  await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
  await page.waitForTimeout(4500); // B's answer arrives here
  await expect(page).toHaveURL(new RegExp(`d=${c}`));
  await expect(chip(page, c)).toHaveAttribute("aria-current", "date");
  await setDelay(context, page, 0);
});

test("slow C1 → C2: summary card at once, inline loader where the times go", async ({
  page,
  context,
}) => {
  await page.goto("/sei");
  await setDelay(context, page, 2000);
  await page.getByRole("link", { name: /^Cut/ }).click();
  await expect(
    page.getByRole("heading", { name: "Pick a time" }),
  ).toBeVisible();
  await expect(page.getByText(/Cut with \+SEI/)).toBeVisible();
  await expect(page.getByText("Finding free times")).toBeVisible();
  await expect(page.getByRole("region", { name: /free on/i })).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByText("Finding free times")).toHaveCount(0);
  await setDelay(context, page, 0);
});
