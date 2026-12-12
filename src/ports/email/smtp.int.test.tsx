/** SMTP adapter against the Mailpit service (docker compose / CI). */
import { describe, expect, it } from "vitest";
import { SmtpEmail } from "./smtp";
import { mailpitInbox, mailpitMessage } from "./testing/mailpit";

const smtp = new SmtpEmail({
  host: process.env.SMTP_HOST ?? "localhost",
  port: Number(process.env.SMTP_PORT ?? 1025),
  from: "bookings@orb.test",
});

describe("SmtpEmail", () => {
  it("delivers once per key, with sender name and attachment", async () => {
    const to = `smtp-${Date.now()}@example.com`;
    const msg = {
      to,
      fromName: "Sei at ORB",
      subject: "Booked: Cut",
      react: <p>Hi Lena</p>,
      idempotencyKey: `${to}:confirmation:1`,
      attachments: [
        {
          filename: "orb-booking.ics",
          content: "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n",
          contentType: "text/calendar",
        },
      ],
    };
    await smtp.send(msg);
    await smtp.send(msg);

    const inbox = await mailpitInbox(to);
    expect(inbox).toHaveLength(1);
    const m = await mailpitMessage(inbox[0].ID);
    expect(m.From).toEqual({
      Name: "Sei at ORB",
      Address: "bookings@orb.test",
    });
    expect(m.HTML).toContain("Hi Lena");
    expect(m.Text.trim()).toBe("Hi Lena");
    expect(m.Attachments[0]).toMatchObject({ FileName: "orb-booking.ics" });
  });
});
