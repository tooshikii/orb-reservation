import { expect, type Page, test } from "@playwright/test";

/** First Tue–Sat at least `minDays` ahead (Berlin), as YYYY-MM-DD. Avoids the 24 h cut-off. */
function workingDayAhead(minDays: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + minDays);
  while ([0, 1].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

async function pickSlot(page: Page, index: number) {
  const slots = page
    .getByRole("region", { name: /free on/i })
    .getByRole("button");
  await expect(slots.first()).toBeVisible();
  await slots.nth(index).click();
}

test("client books with an Instagram handle, changes the time, then cancels", async ({
  page,
}) => {
  await page.goto("/sei");
  await expect(page.getByRole("heading", { name: "+SEI" })).toBeVisible();
  await page.getByRole("link", { name: /^Cut/ }).click();
  await page.waitForURL(/\/time/);
  await expect(
    page.getByRole("heading", { name: "Pick a time" }),
  ).toBeVisible();
  await page.goto(`${page.url()}?d=${workingDayAhead(3)}`);
  await pickSlot(page, 0);
  await page.getByRole("link", { name: /Next(?! free)/ }).click();

  await expect(
    page.getByRole("heading", { name: "Almost done" }),
  ).toBeVisible();
  await page.getByLabel("Your name").fill("E2E Client");
  await page.getByLabel("Your Instagram").fill("@e2e.client");
  await page.getByRole("button", { name: /Book it/ }).click();

  await expect(
    page.getByRole("heading", { name: /You're booked,\s*@e2e\.client\./ }),
  ).toBeVisible();
  // C4 ticket: the full manage link is real text, and ticket + note fit the first 600px.
  const code = new URL(page.url()).pathname.split("/")[2];
  expect(code).toMatch(/^[0-9a-hjkmnp-tv-z]{5}-[0-9a-hjkmnp-tv-z]{5}$/);
  await expect(
    page.getByRole("link", { name: new RegExp(`/b/\\s*${code}`) }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "QR code for your booking link" }),
  ).toBeVisible();
  const noteBottom = await page
    .getByRole("note")
    .evaluate((n) => n.getBoundingClientRect().bottom + window.scrollY);
  expect(noteBottom).toBeLessThanOrEqual(600);
  const manageUrl = page.url().split("?")[0];

  await page.goto(manageUrl);
  await page.getByRole("link", { name: "Change time" }).click();
  await expect(
    page.getByRole("heading", { name: "Pick a new time" }),
  ).toBeVisible();
  await pickSlot(page, 3);
  await page.getByRole("button", { name: /Move/ }).click();
  await expect(page.getByText("Moved. Here's your new time.")).toBeVisible();

  await page.getByRole("link", { name: "Cancel booking" }).click();
  await page.getByLabel(/Reason/).fill("E2E");
  await page.getByRole("button", { name: /Yes, cancel/ }).click();
  await expect(page.getByRole("heading", { name: "Cancelled." })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Book another time/ }),
  ).toHaveAttribute("href", "/sei");
});

test("handle from the per-client link is pre-filled", async ({ page }) => {
  await page.goto("/sei?ig=@lena.m");
  await page.getByRole("link", { name: /^Cut/ }).click();
  await page.waitForURL(/\/time/);
  await page.goto(`${page.url()}&d=${workingDayAhead(4)}`);
  await pickSlot(page, 0);
  await page.getByRole("link", { name: /Next(?! free)/ }).click();
  await expect(page.getByText("Booking as @lena.m")).toBeVisible();
});

test("a 30-character handle wraps on C4b instead of overflowing", async ({
  page,
}) => {
  const handle = "a".repeat(15) + "b".repeat(15);
  await page.goto("/sei");
  await page.getByRole("link", { name: /^Fringe trim/ }).click();
  await page.waitForURL(/\/time/);
  await page.goto(`${page.url()}?d=${workingDayAhead(5)}`);
  await pickSlot(page, 1);
  await page.getByRole("link", { name: /Next(?! free)/ }).click();
  await page.getByLabel("Your name").fill("Long Handle");
  await page.getByLabel("Your Instagram").fill(handle);
  await page.getByRole("button", { name: /Book it/ }).click();

  await expect(page.getByText(`@${handle}.`)).toBeVisible();
  const overflows = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(overflows).toBe(false);
});

test("Next free opens the earliest day with its time selected", async ({
  page,
}) => {
  await page.goto("/sei");
  await page.getByRole("link", { name: /^Cut/ }).click();
  await page.getByRole("link", { name: /^Next free/ }).click();
  await page.waitForURL(/[?&]t=/);
  const chosen = page.getByRole("button", { pressed: true });
  await expect(chosen).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Next(?! free)/ })).toContainText(
    (await chosen.innerText()).replace("✓", "").trim(),
  );
});

/** C1 → C4 for `service`, `daysAhead` out. Returns the manage URL (no ?booked). */
async function book(
  page: Page,
  opts: { service: RegExp; daysAhead: number; name: string } & (
    | { handle: string }
    | { email: string }
  ),
) {
  await page.goto("/sei");
  await page.getByRole("link", { name: opts.service }).click();
  await page.waitForURL(/\/time/);
  await page.goto(`${page.url()}?d=${workingDayAhead(opts.daysAhead)}`);
  await pickSlot(page, 0);
  await page.getByRole("link", { name: /Next(?! free)/ }).click();
  await page.getByLabel("Your name").fill(opts.name);
  if ("handle" in opts) {
    await page.getByLabel("Your Instagram").fill(opts.handle);
  } else {
    await page.getByText("Email", { exact: true }).click(); // radio is sr-only
    await page.getByLabel("Your email").fill(opts.email);
  }
  await page.getByRole("button", { name: /Book it/ }).click();
  await page.waitForURL(/\?booked=/);
  const url = new URL(page.url());
  return `${url.origin}${url.pathname}`;
}

test("a code swapped into the cancel form is refused, not used", async ({
  page,
}) => {
  const manageUrl = await book(page, {
    service: /^Cut/,
    daysAhead: 12,
    name: "Guard Test",
    handle: "guard.test",
  });
  await page.goto(`${manageUrl}/cancel`);
  await page.waitForLoadState("networkidle"); // hydrated: React won't reset the input
  const token = page.locator('input[name="token"]');
  await token.evaluate((i: HTMLInputElement) => {
    i.value = "zzzzz-zzzzz";
  });
  await expect(token).toHaveValue("zzzzz-zzzzz");
  await page.getByRole("button", { name: /Yes, cancel/ }).click();
  await expect(
    page.getByRole("heading", { name: "This link doesn't work." }),
  ).toBeVisible();

  await page.goto(manageUrl);
  await expect(
    page.getByRole("link", { name: "Cancel booking" }),
  ).toBeVisible();
});

test("a returning client sees C4 for what they entered at C3", async ({
  page,
}) => {
  // First booking by handle, then an email for the reminder: the client now has both.
  await book(page, {
    service: /^Cut/,
    daysAhead: 14,
    name: "Ret Client",
    handle: "ret.client",
  });
  await page.getByRole("button", { name: /Remind me by email/ }).click();
  await page.getByLabel("Your email").fill("ret@example.com");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByText(/We'll email you the day before/)).toBeVisible();

  // Handle again: still the handle-only ticket.
  await book(page, {
    service: /^Cut/,
    daysAhead: 16,
    name: "Ret Client",
    handle: "ret.client",
  });
  await expect(
    page.getByRole("heading", { name: /You're booked,\s*@ret\.client\./ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Remind me by email/ }),
  ).toBeVisible();
  await expect(page.getByText(/Details sent to/)).toHaveCount(0);

  // Email this time: first name, and the sent-to line.
  await book(page, {
    service: /^Cut/,
    daysAhead: 25, // past the seeded week off
    name: "Ret Client",
    email: "ret@example.com",
  });
  await expect(
    page.getByRole("heading", { name: /You're booked,\s*Ret\./ }),
  ).toBeVisible();
  await expect(page.getByText("Details sent to ret@example.com")).toBeVisible();
});
