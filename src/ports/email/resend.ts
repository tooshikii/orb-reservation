import type { EmailMessage, EmailPort } from "./port";
import { fromHeader, renderEmail } from "./render";

export const RESEND_URL = "https://api.resend.com/emails";

/** Resend HTTP API (plain `fetch`, no SDK). Resend keeps idempotency keys for 24 h. */
export class ResendEmail implements EmailPort {
  constructor(private opts: { apiKey: string; from: string }) {}

  async send(msg: EmailMessage) {
    const { html, text } = await renderEmail(msg.react);
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.opts.apiKey}`,
        "content-type": "application/json",
        "idempotency-key": msg.idempotencyKey,
      },
      body: JSON.stringify({
        from: fromHeader(msg.fromName, this.opts.from),
        to: [msg.to],
        subject: msg.subject,
        html,
        text,
        attachments: msg.attachments?.map((a) => ({
          filename: a.filename,
          content: Buffer.from(a.content).toString("base64"),
          content_type: a.contentType,
        })),
      }),
    });
    if (!res.ok)
      throw new Error(
        `Resend ${res.status}: ${await res.text().catch(() => "")}`,
      );
    const { id } = (await res.json()) as { id: string };
    return { id };
  }
}
