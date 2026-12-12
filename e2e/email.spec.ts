import { expect, test } from "@playwright/test";
import {
  mailpitInbox,
  mailpitMessage,
} from "../src/ports/email/testing/mailpit";
import { workingDayAhead } from "./dates";

/** Newest message to `to` whose subject matches, once Mailpit has it. */
async function waitForEmail(to: string, subject: RegExp) {
  let id = "";
  await expect
    .poll(
      async () => {
        const hit = (await mailpitInbox(to)).find((m) =>
          subject.test(m.Subject),
        );
        id = hit?.ID ?? "";
        return id;
      },
      { timeout: 15_000 },
    )
    .not.toBe("");
  return mailpitMessage(id);
}

test("email booking: confirmation in Mailpit, its link opens the booking", async ({
  page,
}) => {
  const to = `e2e-${Date.now()}@example.com`;
  await page.goto("/sei");
  await page.getByRole("link", { name: /^Cut/ }).click();
  await page.waitForURL(/\/time/);
  await page.goto(`${page.url()}?d=${workingDayAhead(20)}`);
  await page
    .getByRole("region", { name: /free on/i })
    .getByRole("button")
    .first()
    .click();
  await page.getByRole("link", { name: /Next(?! free)/ }).click();
  await page.getByLabel("Your name").fill("Mail Test");
  await page.getByText("Email", { exact: true }).click();
  await page.getByLabel("Your email").fill(to);
  await page.getByRole("button", { name: /Book it/ }).click();
  await expect(page.getByText(`Details sent to ${to}`)).toBeVisible();
  const manageUrl = page.url().split("?")[0];

  const mail = await waitForEmail(to, /^Booked: Cut, /);
  expect(mail.From).toMatchObject({ Name: "Sei at ORB" });
  expect(mail.Attachments.map((a) => a.FileName)).toContain("orb-booking.ics");
  const link = mail.HTML.match(/href="([^"]*\/b\/[^"/]+)"/)?.[1];
  expect(link).toBe(manageUrl);

  await page.goto(link ?? "");
  await expect(page.getByRole("link", { name: "Change time" })).toBeVisible();

  await page.getByRole("link", { name: "Cancel booking" }).click();
  await page.getByRole("button", { name: /Yes, cancel/ }).click();
  await expect(page.getByText("We've emailed you a copy.")).toBeVisible();
  await waitForEmail(to, /^Cancelled: Cut, /);
});
