import type { ReactElement } from "react";

export type EmailAttachment = {
  filename: string;
  content: string;
  contentType: string;
};

/** One email. `fromName` is the sender's display name; the address is the salon's one sender. */
export type EmailMessage = {
  to: string;
  fromName: string;
  subject: string;
  react: ReactElement;
  attachments?: EmailAttachment[];
  /** `{bookingId}:{type}:{version}`. The same key sends once. */
  idempotencyKey: string;
};

/** App-owned email interface. Spec: architecture/overview.md, integrations.md "Email". */
export interface EmailPort {
  /** Sends the email, or does nothing if its key was sent before. Returns the provider's id. */
  send(message: EmailMessage): Promise<{ id: string }>;
}
