import { expect, test } from "@playwright/test";
import { addDays, dateIn, isoWeekday } from "../src/domain/time";
import { mailpitInbox } from "../src/ports/email/testing/mailpit";
import { workingDayAhead } from "./dates";
import { login } from "./login";

/** A Monday (Sei's day off) at least `minDays` ahead. */
function mondayAhead(minDays: number) {
  let d = addDays(dateIn(new Date()), minDays);
  while (isoWeekday(d) !== 1) d = addDays(d, 1);
  return d;
}

test.beforeEach(async ({ page }) => {
  await login(page, "sei@orb.test");
});

test("S1 home: rows, colour, booking link", async ({ page }) => {
  await page.goto("/me");
  await expect(page.getByRole("heading", { name: "Hi +SEI" })).toBeVisible();
  await expect(page.getByRole("link", { name: /My services/ })).toContainText(
    "3 services",
  );
  await expect(
    page.getByRole("link", { name: /My working hours/ }),
  ).toContainText("Tue to Sat");
  await expect(page.getByText(/\/sei$/)).toBeVisible();

  await page.getByRole("button", { name: "Lilac" }).click();
  await expect(page.getByRole("button", { name: "Lilac" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByText(/Lilac · how clients see/)).toBeVisible();
  await page.getByRole("button", { name: "Ice" }).click();
  await expect(page.getByRole("button", { name: "Ice" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByText("Make a link for one client").click();
  await page.getByLabel("Their Instagram").fill("@Lena.M");
  await expect(page.getByText(/\/sei\?ig=lena\.m$/)).toBeVisible();

  // Stylists can't open the admin screen.
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/me$/);
});

test("S2/S3: add a long service, then hide it", async ({ page }) => {
  await page.goto("/me/services");
  await page.getByRole("link", { name: "+ Add a service" }).click();
  await page.getByLabel("Name", { exact: true }).fill("E2E colour");
  await page.getByLabel("Price (€)").fill("90");
  await page.getByLabel("Total time (minutes)").fill("120");
  await page.getByLabel("Long service").check();
  await expect(page.getByLabel(/Blocked opening/)).toHaveValue("60");
  await page.getByLabel(/Blocked opening/).fill("110");
  await page.getByRole("button", { name: /Save/ }).click();
  await expect(page.getByText(/opening must be at least 15/)).toBeVisible();
  await page.getByLabel(/Blocked opening/).fill("45");
  await expect(
    page.getByText(/blocked until 10:45, open until 12:00/),
  ).toBeVisible();
  await page.getByRole("button", { name: /Save/ }).click();

  await expect(page).toHaveURL(/\/me\/services$/);
  const row = page.getByRole("listitem").filter({ hasText: "E2E colour" });
  await expect(row).toContainText("long · 45 min blocked");
  await row.getByRole("link").click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
    "E2E colour",
  );
  // Next keeps the previous route mounted (hidden): match visible elements only.
  await page
    .getByLabel("Hide from clients for now")
    .filter({ visible: true })
    .check();
  await page.getByRole("button", { name: /Save/ }).click();
  await expect(page).toHaveURL(/\/me\/services$/);
  await expect(
    page.getByRole("listitem").filter({ hasText: "E2E colour" }),
  ).toContainText("hidden");

  await page.goto("/sei");
  await expect(page.getByText("E2E colour")).toHaveCount(0);
});

test("S4: save hours, nothing outside", async ({ page }) => {
  await page.goto("/me/hours");
  await expect(
    page.getByRole("listitem", { name: "Tuesday" }).getByLabel("Tuesday From"),
  ).toHaveValue("10:00");
  await page.getByRole("button", { name: /Save hours/ }).click();
  await expect(
    page.getByText("Saved. No bookings fall outside your hours."),
  ).toBeVisible();
});

test("S5: add a day off and remove it", async ({ page }) => {
  const day = workingDayAhead(50);
  await page.goto("/me/time-off");
  await page.getByLabel("From", { exact: true }).fill(day);
  await page.getByLabel("To", { exact: true }).fill(day);
  await page.getByLabel(/Private note/).fill("E2E dentist");
  await page.getByRole("button", { name: /^Add/ }).click();
  await expect(page.getByText("Added.")).toBeVisible();
  const row = page.getByRole("listitem").filter({ hasText: "E2E dentist" });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: /Remove/ }).click();
  await expect(page.getByText("E2E dentist")).toHaveCount(0);
});

test("S6 + S-08: add a DM booking, move it by squeezing in, cancel it", async ({
  page,
}) => {
  const to = `dm-${Date.now()}@example.com`;
  await page.goto("/me");
  await page.getByRole("link", { name: /Add a booking from a DM/ }).click();
  await expect(
    page.getByRole("heading", { name: "Add a booking" }),
  ).toBeVisible();
  await page.getByLabel("Client name").fill("Dee Em");
  await page.getByLabel("Instagram", { exact: true }).fill("@dee.em");
  await page.getByLabel("Email (optional)").fill(to);
  await page.getByLabel("Service").selectOption({ label: "Fringe trim" });
  await page.getByLabel("Day").fill(workingDayAhead(30));
  const slots = page
    .getByRole("group", { name: "Start time" })
    .getByRole("radio");
  await expect(slots.first()).toBeAttached();
  await page
    .getByRole("group", { name: "Start time" })
    .locator("label")
    .first()
    .click();
  await expect(page.getByText("Email Dee a confirmation")).toBeVisible();
  await page.getByRole("button", { name: /Add booking/ }).click();

  await expect(page.getByRole("heading", { name: "Added." })).toBeVisible();
  await expect
    .poll(async () => (await mailpitInbox(to)).map((m) => m.Subject).join(), {
      timeout: 15_000,
    })
    .toMatch(/^Booked: Fringe trim/);

  await page.getByRole("link", { name: "Open booking" }).click();
  await expect(page.getByText("Dee Em")).toBeVisible();
  const monday = mondayAhead(21);
  await page.getByLabel("Day").fill(monday);
  await page.getByLabel("Squeeze in at another time anyway").check();
  await page.getByLabel("Start time").fill("09:00");
  await page.getByRole("button", { name: /^Move/ }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Moved." }),
  ).toBeVisible();
  await expect(page.getByText(/Mon .*, 09:00/)).toBeVisible();

  // The client's page offers the stylist view to the signed-in owner.
  const code = new URL(page.url()).pathname.split("/").at(-1);
  await page.goto(`/b/${code}`);
  await page.getByRole("link", { name: /Move or cancel as stylist/ }).click();

  await expect(page).toHaveURL(/\/me\/b\//);
  await page
    .getByRole("link", { name: "Cancel booking" })
    .filter({ visible: true })
    .click();
  await expect(page.getByText("Dee Em gets an email.")).toBeVisible();
  await page
    .getByRole("button", { name: /Yes, cancel/ })
    .filter({ visible: true })
    .click();
  await expect(page.getByText("Cancelled.", { exact: true })).toBeVisible();
  await expect
    .poll(
      async () =>
        (await mailpitInbox(to)).some((m) =>
          /^Cancelled: Fringe trim/.test(m.Subject),
        ),
      {
        timeout: 15_000,
      },
    )
    .toBe(true);
});
