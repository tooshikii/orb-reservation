import type { EmailMessage, EmailPort } from "./port";
import { renderEmail } from "./render";
import { SentKeys } from "./sent-keys";

export type RecordedEmail = Omit<EmailMessage, "react"> & {
  id: string;
  html: string;
  text: string;
};

/** In-memory email for tests and local runs. Keeps what was sent in `sent`. */
export class RecordingEmail implements EmailPort {
  readonly sent: RecordedEmail[] = [];
  private keys = new SentKeys();

  reset() {
    this.sent.length = 0;
    this.keys.clear();
  }

  /** Emails to one address, oldest first. */
  to(address: string) {
    return this.sent.filter((m) => m.to === address);
  }

  send({ react, ...msg }: EmailMessage) {
    return this.keys.once(msg.idempotencyKey, async () => {
      const id = `rec-${this.sent.length + 1}`;
      this.sent.push({ ...msg, id, ...(await renderEmail(react)) });
      return id;
    });
  }
}
