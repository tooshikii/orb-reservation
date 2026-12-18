import { expect, type Page, test } from "@playwright/test";
import { workingDayAhead } from "./dates";
import { login } from "./login";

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

  // Not getByText: Next's route announcer reads the same h1 out.
  await expect(
    page.getByRole("heading", { name: new RegExp(`@${handle}\\.`) }),
  ).toBeVisible();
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

test("approval: a cut in a bleach's open part asks for email, waits, Sei accepts", async ({
  page,
}) => {
  const day = workingDayAhead(30);
  // Bleach + tone at 10:00 (hard 10–11, soft 11–13), booked by handle.
  await page.goto(`/sei`);
  await page.getByRole("link", { name: /^Bleach/ }).click();
  await page.waitForURL(/\/time/);
  await page.goto(`${page.url()}?d=${day}`);
  await page.getByRole("button", { name: /^10:00/ }).click();
  await page.getByRole("link", { name: /Next(?! free)/ }).click();
  await page.getByLabel("Your name").fill("E2E Bea");
  await page.getByLabel("Your Instagram").fill("@e2e.bea");
  await page.getByRole("button", { name: /Book it/ }).click();
  await expect(
    page.getByRole("heading", { name: /You're booked/ }),
  ).toBeVisible();

  await page.goto(`/sei`);
  await page.getByRole("link", { name: /^Cut/ }).click();
  await page.waitForURL(/\/time/);
  await page.goto(`${page.url()}?d=${day}`);
  const grid = page.getByRole("region", { name: /free on/i });
  await expect(grid.getByRole("button", { name: /^10:30/ })).toHaveCount(0);
  const ask = grid.getByRole("button", { name: /^11:30\s*ask/ });
  await expect(ask).toBeVisible();
  await expect(page.getByText(/Marked times need Sei's OK/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Contact Sei" })).toBeVisible();
  await ask.click();
  await page.getByRole("link", { name: /Next(?! free)/ }).click();

  // C3: email only for a time that needs approval.
  await expect(page.getByText(/This time needs Sei's OK/)).toBeVisible();
  await expect(page.getByRole("radio", { name: "Instagram" })).toHaveCount(0);
  await page.getByLabel("Your name").fill("E2E Lena");
  await page.getByLabel("Your email").fill("e2e.lena@example.com");
  await page.getByRole("button", { name: /Book it/ }).click();
  await expect(
    page.getByRole("heading", { name: /Request sent/ }),
  ).toBeVisible();

  await login(page, "sei@orb.test");
  await page.goto("/me");
  const waiting = page.getByRole("region", { name: "Waiting for you" });
  const row = waiting.getByRole("listitem").filter({ hasText: "E2E Lena" });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Accept" }).click();
  await expect(
    page.getByRole("listitem").filter({ hasText: "E2E Lena" }),
  ).toHaveCount(0);
});
