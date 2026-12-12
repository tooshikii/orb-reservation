/** One behaviour suite for EmailPort adapters (recording and Resend over MSW). SMTP: `smtp.int.test.ts`. */
import { setupServer } from "msw/node";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { EmailMessage, EmailPort } from "./port";
import { RecordingEmail } from "./recording";
import { ResendEmail } from "./resend";
import { fakeResendApi } from "./testing/resend-api";

type Delivered = {
  to: string;
  from: string;
  subject: string;
  html: string;
  text: string;
  attachments: { filename: string; content: string }[];
};
type Harness = { port: EmailPort; delivered(): Delivered[] };

const FROM = "bookings@orb.test";
const msg = (over: Partial<EmailMessage> = {}): EmailMessage => ({
  to: "lena@example.com",
  fromName: "Sei at ORB",
  subject: "Booked: Cut",
  react: <p>Hi Lena</p>,
  idempotencyKey: "b1:confirmation:1",
  ...over,
});

const resend = fakeResendApi();
const server = setupServer(...resend.handlers);
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());

const recording = new RecordingEmail();

const adapters: [string, () => Harness][] = [
  [
    "RecordingEmail",
    () => {
      recording.reset();
      return {
        port: recording,
        delivered: () =>
          recording.sent.map((m) => ({
            to: m.to,
            from: m.fromName,
            subject: m.subject,
            html: m.html,
            text: m.text,
            attachments: m.attachments ?? [],
          })),
      };
    },
  ],
  [
    "ResendEmail",
    () => {
      resend.reset();
      return {
        port: new ResendEmail({ apiKey: "re_test", from: FROM }),
        delivered: () =>
          resend.state.emails.map((e) => ({
            to: e.to[0],
            from: e.from,
            subject: e.subject,
            html: e.html,
            text: e.text,
            attachments: (e.attachments ?? []).map((a) => ({
              filename: a.filename,
              content: Buffer.from(a.content, "base64").toString(),
            })),
          })),
      };
    },
  ],
];

describe.each(adapters)("EmailPort contract: %s", (_name, make) => {
  let h: Harness;
  beforeEach(() => {
    h = make();
  });

  it("sends rendered HTML and text", async () => {
    const { id } = await h.port.send(msg());
    expect(id).toBeTruthy();
    const [d] = h.delivered();
    expect(d).toMatchObject({ to: "lena@example.com", subject: "Booked: Cut" });
    expect(d.from).toContain("Sei at ORB");
    expect(d.html).toContain("<p>Hi Lena</p>");
    expect(d.text.trim()).toBe("Hi Lena");
  });

  it("sends a key once", async () => {
    const a = await h.port.send(msg());
    const b = await h.port.send(msg());
    expect(b.id).toBe(a.id);
    await h.port.send(msg({ idempotencyKey: "b1:changed:2" }));
    expect(h.delivered()).toHaveLength(2);
  });

  it("passes attachments", async () => {
    await h.port.send(
      msg({
        attachments: [
          {
            filename: "orb-booking.ics",
            content: "BEGIN:VCALENDAR",
            contentType: "text/calendar",
          },
        ],
      }),
    );
    expect(h.delivered()[0].attachments).toMatchObject([
      { filename: "orb-booking.ics", content: "BEGIN:VCALENDAR" },
    ]);
  });
});

describe("ResendEmail", () => {
  it("throws when Resend refuses", async () => {
    resend.reset();
    resend.state.failWith = 422;
    await expect(
      new ResendEmail({ apiKey: "re_test", from: FROM }).send(msg()),
    ).rejects.toThrow(/Resend 422/);
  });
});
