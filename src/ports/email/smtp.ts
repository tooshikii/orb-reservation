import { createTransport, type Transporter } from "nodemailer";
import type { EmailMessage, EmailPort } from "./port";
import { fromHeader, renderEmail } from "./render";
import { SentKeys } from "./sent-keys";

/**
 * Plain SMTP, for Mailpit in local dev and Playwright. No auth, no TLS.
 * Idempotency is per process (SMTP has none).
 */
export class SmtpEmail implements EmailPort {
  private transport: Transporter;
  private keys = new SentKeys();

  constructor(private opts: { host: string; port: number; from: string }) {
    this.transport = createTransport({
      host: opts.host,
      port: opts.port,
      secure: false,
      ignoreTLS: true,
    });
  }

  send(msg: EmailMessage) {
    return this.keys.once(msg.idempotencyKey, async () => {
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
      return info.messageId;
    });
  }
}
