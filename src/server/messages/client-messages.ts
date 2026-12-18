/**
 * `ClientMessagePort` (integrations.md "Client messages"): one message per booking event, on the
 * booking's contact channel. Trial: email only (decided 2026-12-17). WhatsApp plugs in here at rollout.
 */

import type { BookingEmailKind } from "@/emails/booking-email";
import type { EmailPort } from "@/ports/email";
import { type BookingView, clientEmail, emailCtx } from "../email/compose";
import { type SendOutcome, trySend } from "../email/notify";

export type ClientMessageType =
  | "confirmation"
  | "reminder"
  | "changed"
  | "cancelled"
  | "request_sent"
  | "approved"
  | "declined"
  | "expired";

export interface ClientMessagePort {
  /** Sends the message, or nothing if the channel takes none (Instagram). Never throws. */
  notify(view: BookingView, type: ClientMessageType): Promise<SendOutcome>;
}

const EMAIL_KIND: Record<ClientMessageType, BookingEmailKind> = {
  confirmation: "confirmation",
  reminder: "reminder",
  changed: "changed",
  cancelled: "cancelled",
  request_sent: "requested",
  approved: "approved",
  declined: "declined",
  expired: "expired",
};

/**
 * Email adapter. `contact = email` gets every message; `instagram` gets only a reminder it opted into
 * (C4b), which `clientEmail` already decides.
 */
export function clientMessages(email: EmailPort, now: Date): ClientMessagePort {
  return {
    notify: (view, type) =>
      trySend(email, clientEmail(view, EMAIL_KIND[type], emailCtx(now))),
  };
}

/** Message type for an email kind (the reverse of the map above). */
export function messageType(kind: BookingEmailKind): ClientMessageType {
  return kind === "requested" ? "request_sent" : kind;
}
