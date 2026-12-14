import { expect, test } from "@playwright/test";

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`forward navigation C1 → C2 → back lands on the right page (motion: ${reducedMotion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/sei");
    await page.getByRole("link", { name: /^Cut/ }).click();
    await expect(
      page.getByRole("heading", { name: "Pick a time" }),
    ).toBeVisible();
    // One visible header (Next keeps the old route mounted but hidden).
    await expect(page.locator("header").filter({ visible: true })).toHaveCount(
      1,
    );
    await page.getByRole("link", { name: "Change" }).click();
    await expect(page.getByRole("heading", { name: "+SEI" })).toBeVisible();
  });
}

test("loader shows the static logotype under reduced motion", async ({
  page,
  context,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/sei");
  const href = await page
    .getByRole("link", { name: /^Cut/ })
    .getAttribute("href");
  const { hostname } = new URL(page.url());
  const delay = (value: string) =>
    context.addCookies([
      { name: "e2e-delay", value, domain: hostname, path: "/" },
    ]);
  await delay("4000");
  // The shell streams the loader first; the page data follows after the delay.
  await page.goto(href ?? "", { waitUntil: "commit" });
  const letter = page.locator(".orb-hop").first();
  await expect(letter).toBeAttached();
  expect(
    await letter.evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
  await delay("0");
});
