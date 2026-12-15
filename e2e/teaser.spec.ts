import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { booking } from "../src/db/schema";

const lines = [
  "A new way to book is on its way. Until then, slide into our DMs.",
  "Patience. Your hair is growing anyway.",
  "Stop poking. It tickles.",
  "Nope, still not ready. Soon, promise.",
  "Okay okay. You can book by DM for now.",
];

test("tapping the logo jumps and cycles the subline, wrapping", async ({
  page,
}) => {
  await page.goto("/");
  const logo = page.getByRole("button", { name: "Make Orb+ jump" });
  const sub = page.locator("p[aria-live=polite]");
  await expect(sub).toHaveText(lines[0]);
  for (const line of [...lines.slice(1), lines[0]]) {
    await logo.click();
    await expect(sub).toHaveText(line);
  }
  await expect(logo).toHaveClass(/orb-big/);
  // The wave resumes once the last letter lands.
  await expect(logo).not.toHaveClass(/orb-big/, { timeout: 3000 });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("letters do not hop; a tap still swaps the line", async ({ page }) => {
    await page.goto("/");
    const names = () =>
      page.$$eval(".orb-hop", (els) =>
        els.map((el) => getComputedStyle(el).animationName),
      );
    expect(await names()).toEqual(["none", "none", "none", "none"]);
    await page.getByRole("button", { name: "Make Orb+ jump" }).click();
    expect(await names()).toEqual(["none", "none", "none", "none"]);
    await expect(page.locator("p[aria-live=polite]")).toHaveText(lines[1]);
  });
});

test("smoke: stylist page and /b/[token] still return 200", async ({
  page,
}) => {
  expect((await page.goto("/sei"))?.status()).toBe(200);
  const { db, close } = createDb();
  try {
    const [row] = await db
      .select({ token: booking.manageToken })
      .from(booking)
      .where(eq(booking.status, "confirmed"))
      .limit(1);
    expect((await page.goto(`/b/${row.token}`))?.status()).toBe(200);
  } finally {
    await close();
  }
});
