/**
 * Builds booking emails from DB rows. Pure: no I/O.
 * Spec: architecture/integrations.md "Email", mockup C5, stories C-05 to C-08, S-09.
 */
import { bookingRules } from "@/config/booking-rules";
import type * as s from "@/db/schema";
import { addDays, dateIn } from "@/domain/time";
import { BookingEmail, type BookingEmailKind } from "@/emails/booking-email";
import {
  InviteEmail,
  ReconnectEmail,
  StylistNotice,
} from "@/emails/stylist-emails";
import { appUrl } from "@/lib/app-url";
import { bookingEvent } from "@/lib/booking-event";
import { icsEvent } from "@/lib/calendar-links";
import { aboutTime, day, dayTime, price, time } from "@/lib/format";
import { managePath, mapLink } from "@/lib/links";
import { t } from "@/messages/en";
import type { EmailMessage } from "@/ports/email";
import tokens from "../../../design/tokens/tokens.json";

export type BookingView = {
  booking: typeof s.booking.$inferSelect;
  stylist: typeof s.stylist.$inferSelect;
  client: typeof s.client.$inferSelect;
  salon: { address: string; directions: string };
  /** The stylist's sign-in email. */
  stylistEmail: string | null;
};

/** What happened to a booking. `changed` carries the old start for the stylist's line. */
export type BookingChange = (
  | { type: "booked" }
  | { type: "changed"; previousStartsAt: Date }
  | { type: "cancelled" }
  /** Approval results: the client hears; the stylist (or the job) made it, so no stylist notice. */
  | { type: "approved" }
  | { type: "declined" }
  | { type: "expired" }
) & {
  /** `stylist`: the stylist made the change (S6, S-08), so they get no notice. */
  by?: "client" | "stylist";
};

/** A change as emails see it: a booked pending booking is a request. */
type ChangeKind =
  | "booked"
  | "requested"
  | "changed"
  | "cancelled"
  | "approved"
  | "declined"
  | "expired";

/** Kinds the stylist gets a notice for. */
const NOTICE_KINDS = ["booked", "requested", "changed", "cancelled"] as const;
type NoticeKind = (typeof NOTICE_KINDS)[number];
const isNoticeKind = (k: ChangeKind): k is NoticeKind =>
  (NOTICE_KINDS as readonly ChangeKind[]).includes(k);

/** Every email type in an idempotency key. */
export type EmailType = BookingEmailKind | `stylist-${NoticeKind}`;

export type EmailCtx = { appUrl: string; now: Date };
export const emailCtx = (now: Date): EmailCtx => ({ appUrl: appUrl(), now });

const copy = t.email;
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const minutes = (b: BookingView["booking"]) =>
  Math.round((b.endsAt.getTime() - b.startsAt.getTime()) / 60_000);
const whenSubject = (d: Date) => copy.when(day(d), time(d));

function changeKind(v: BookingView, change: BookingChange): ChangeKind {
  return change.type === "booked" && v.booking.status === "pending"
    ? "requested"
    : change.type;
}

const CLIENT_KIND: Record<ChangeKind, BookingEmailKind> = {
  booked: "confirmation",
  requested: "requested",
  changed: "changed",
  cancelled: "cancelled",
  approved: "approved",
  declined: "declined",
  expired: "expired",
};

/** Which client email a change sends. */
export const clientKindFor = (v: BookingView, change: BookingChange) =>
  CLIENT_KIND[changeKind(v, change)];

/** Idempotency key `{bookingId}:{type}:{version}` (integrations.md). */
export function emailKey(b: BookingView["booking"], type: EmailType): string {
  const version =
    type === "reminder"
      ? b.startsAt.getTime()
      : type === "changed" || type === "stylist-changed"
        ? b.updatedAt.getTime()
        : 1;
  return `${b.id}:${type}:${version}`;
}

/**
 * Client email for a booking, or null. Sent only to bookings made with an email (C3 switch);
 * a handle-only booking gets just the reminder it opted into on C4b.
 */
export function clientEmail(
  v: BookingView,
  kind: BookingEmailKind,
  { appUrl, now }: EmailCtx,
): EmailMessage | null {
  const { booking: b, stylist, client, salon } = v;
  if (!client.email) return null;
  if (b.contact !== "email" && !(kind === "reminder" && b.reminder))
    return null;
  const manageUrl = `${appUrl}${managePath(b.manageToken)}`;
  const withIcs =
    kind === "confirmation" || kind === "changed" || kind === "approved";
  return {
    to: client.email,
    fromName: copy.fromName(stylist.displayName),
    subject: clientSubject(kind, b.serviceName, b.startsAt, now),
    idempotencyKey: emailKey(b, kind),
    attachments: withIcs
      ? [
          {
            filename: copy.icsFilename,
            content: icsEvent(
              bookingEvent({ booking: b, stylist, salon }, now),
            ),
            contentType: "text/calendar; charset=utf-8; method=PUBLISH",
          },
        ]
      : undefined,
    react: (
      <BookingEmail
        kind={kind}
        appUrl={appUrl}
        accent={tokens.accent[stylist.accent]}
        clientName={firstName(client.name)}
        stylistName={stylist.displayName}
        stylistTitle={t.stylist.title(stylist.displayName)}
        when={dayTime(b.startsAt)}
        what={copy.what(
          b.serviceName,
          aboutTime(minutes(b)).toLowerCase(),
          price(b.priceCents, b.priceFrom),
        )}
        address={salon.address}
        mapUrl={mapLink(salon.address)}
        directions={salon.directions}
        manageUrl={manageUrl}
        icsUrl={`${manageUrl}/ics`}
        stylistPageUrl={`${appUrl}/${stylist.slug}`}
        privacyUrl={`${appUrl}/privacy`}
        cutoffHours={bookingRules.CHANGE_CUTOFF_HOURS}
        pendingHours={bookingRules.PENDING_HOLD_HOURS}
      />
    ),
  };
}

function clientSubject(
  kind: BookingEmailKind,
  service: string,
  startsAt: Date,
  now: Date,
) {
  if (kind === "reminder")
    return copy.subject.reminder(
      reminderDay(startsAt, now),
      service,
      time(startsAt),
    );
  return copy.subject[kind](service, whenSubject(startsAt));
}

/** "Today", "Tomorrow" or "Tue 15 Dec" (Berlin dates). */
function reminderDay(startsAt: Date, now: Date) {
  const d = dateIn(startsAt);
  if (d === dateIn(now)) return copy.today;
  if (d === addDays(dateIn(now), 1)) return copy.tomorrow;
  return day(startsAt);
}

/** S-09: one-line notice to the stylist. Null if the stylist has no email. */
export function stylistNotice(
  v: BookingView,
  change: BookingChange,
  { appUrl }: EmailCtx,
): EmailMessage | null {
  const { booking: b, stylist, client, stylistEmail } = v;
  if (!stylistEmail) return null;
  const notice = copy.stylist;
  const kind = changeKind(v, change);
  if (!isNoticeKind(kind)) return null;
  const at = dayTime(b.startsAt);
  const line =
    change.type === "changed"
      ? notice.line.changed(
          b.serviceName,
          client.name,
          dayTime(change.previousStartsAt),
          at,
        )
      : notice.line[kind === "changed" ? "booked" : kind](
          b.serviceName,
          client.name,
          at,
        );
  const details = [
    notice.contact(client.email, client.instagramHandle),
    change.type === "booked" && b.note ? notice.note(b.note) : null,
    change.type === "cancelled" && b.cancelNote
      ? notice.reason(b.cancelNote)
      : null,
  ].filter((x): x is string => !!x);
  return {
    to: stylistEmail,
    fromName: copy.fromName(stylist.displayName),
    subject: notice.subject[kind](
      b.serviceName,
      client.name,
      whenSubject(b.startsAt),
    ),
    idempotencyKey: emailKey(b, `stylist-${kind}`),
    react: (
      <StylistNotice
        appUrl={appUrl}
        stylistName={stylist.displayName}
        line={line}
        details={details}
        manageUrl={`${appUrl}${managePath(b.manageToken)}`}
      />
    ),
  };
}

/** Sent once when Google refuses a stylist's calendar access. `now` versions the key. */
export function reconnectEmail(
  stylist: { id: string; displayName: string },
  to: string,
  { appUrl, now }: EmailCtx,
): EmailMessage {
  return {
    to,
    fromName: copy.fromName(stylist.displayName),
    subject: copy.reconnect.subject,
    idempotencyKey: `${stylist.id}:reconnect:${now.getTime()}`,
    react: (
      <ReconnectEmail
        appUrl={appUrl}
        stylistName={stylist.displayName}
        signInUrl={`${appUrl}/sign-in`}
      />
    ),
  };
}

/** A1 invite: one per address (the key never changes, so a second invite isn't resent). */
export function inviteEmail(
  to: { name: string; email: string },
  { appUrl }: EmailCtx,
): EmailMessage {
  return {
    to: to.email,
    fromName: t.salon.name,
    subject: copy.invite.subject,
    idempotencyKey: `invite:${to.email}`,
    react: (
      <InviteEmail
        appUrl={appUrl}
        name={firstName(to.name)}
        signInUrl={`${appUrl}/sign-in`}
      />
    ),
  };
}
