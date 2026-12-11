import type { EmailMessage, EmailPort } from "./port";
import { renderEmail } from "./render";

export type RecordedEmail = Omit<EmailMessage, "react"> & {
  id: string;
  html: string;
  text: string;
};

/** In-memory email for tests and local runs. Keeps what was sent in `sent`. */
export class RecordingEmail implements EmailPort {
  readonly sent: RecordedEmail[] = [];
  private byKey = new Map<string, string>();

  reset() {
    this.sent.length = 0;
    this.byKey.clear();
  }

  /** Emails to one address, oldest first. */
  to(address: string) {
    return this.sent.filter((m) => m.to === address);
  }

  async send({ react, ...msg }: EmailMessage) {
    const seen = this.byKey.get(msg.idempotencyKey);
    if (seen) return { id: seen };
    const id = `rec-${this.sent.length + 1}`;
    this.byKey.set(msg.idempotencyKey, id);
    this.sent.push({ ...msg, id, ...(await renderEmail(react)) });
    return { id };
  }
}
