import { createTransport, type Transporter } from "nodemailer";
import type { EmailMessage, EmailPort } from "./port";
import { fromHeader, renderEmail } from "./render";

/**
 * Plain SMTP, for Mailpit in local dev and Playwright. No auth, no TLS.
 * Idempotency is per process (SMTP has none).
 */
export class SmtpEmail implements EmailPort {
  private transport: Transporter;
  private byKey = new Map<string, string>();

  constructor(private opts: { host: string; port: number; from: string }) {
    this.transport = createTransport({
      host: opts.host,
      port: opts.port,
      secure: false,
      ignoreTLS: true,
    });
  }

  async send(msg: EmailMessage) {
    const seen = this.byKey.get(msg.idempotencyKey);
    if (seen) return { id: seen };
    const { html, text } = await renderEmail(msg.react);
    const info = await this.transport.sendMail({
      from: fromHeader(msg.fromName, this.opts.from),
      to: msg.to,
      subject: msg.subject,
      html,
      text,
      headers: { "X-Idempotency-Key": msg.idempotencyKey },
      attachments: msg.attachments?.map((a) => ({
        filename: a.filename,
        content: a.content,
        contentType: a.contentType,
      })),
    });
    this.byKey.set(msg.idempotencyKey, info.messageId);
    return { id: info.messageId };
  }
}
