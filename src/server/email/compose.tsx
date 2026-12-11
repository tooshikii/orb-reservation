/**
 * Builds booking emails from DB rows. Pure: no I/O.
 * Spec: architecture/integrations.md "Email", mockup C5, stories C-05 to C-08, S-09.
 */
import { bookingRules } from "@/config/booking-rules";
import type * as s from "@/db/schema";
import { addDays, dateIn } from "@/domain/time";
import { BookingEmail, type BookingEmailKind } from "@/emails/booking-email";
import { ReconnectEmail, StylistNotice } from "@/emails/stylist-emails";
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
export type BookingEvent =
  | { type: "booked" }
  | { type: "changed"; previousStartsAt: Date }
  | { type: "cancelled" };

type Ctx = { appUrl: string; now: Date };

const e = t.email;
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const minutes = (b: BookingView["booking"]) =>
  Math.round((b.endsAt.getTime() - b.startsAt.getTime()) / 60_000);
const whenSubject = (d: Date) => e.when(day(d), time(d));

/** Idempotency key `{bookingId}:{type}:{version}` (integrations.md). */
export function emailKey(b: BookingView["booking"], type: string): string {
  const version =
    type === "reminder"
      ? b.startsAt.getTime()
      : type.endsWith("changed")
        ? b.updatedAt.getTime()
        : 1;
  return `${b.id}:${type}:${version}`;
}

/** Which client email an event sends. Pending bookings get "request sent". */
function clientKind(v: BookingView, ev: BookingEvent): BookingEmailKind {
  if (ev.type === "cancelled") return "cancelled";
  if (ev.type === "changed") return "changed";
  return v.booking.status === "pending" ? "requested" : "confirmation";
}

/**
 * Client email for a booking, or null. Sent only to bookings made with an email (C3 switch);
 * a handle-only booking gets just the reminder it opted into on C4b.
 */
export function clientEmail(
  v: BookingView,
  kind: BookingEmailKind,
  { appUrl, now }: Ctx,
): EmailMessage | null {
  const { booking: b, stylist, client, salon } = v;
  if (!client.email) return null;
  if (b.contact !== "email" && !(kind === "reminder" && b.reminder))
    return null;
  const manageUrl = `${appUrl}${managePath(b.manageToken)}`;
  const subjects: Record<BookingEmailKind, string> = {
    confirmation: e.subject.confirmation(
      b.serviceName,
      whenSubject(b.startsAt),
    ),
    requested: e.subject.requested(b.serviceName, whenSubject(b.startsAt)),
    changed: e.subject.changed(b.serviceName, whenSubject(b.startsAt)),
    cancelled: e.subject.cancelled(b.serviceName, whenSubject(b.startsAt)),
    reminder: e.subject.reminder(
      reminderDay(b.startsAt, now),
      b.serviceName,
      time(b.startsAt),
    ),
  };
  const withIcs = kind === "confirmation" || kind === "changed";
  return {
    to: client.email,
    fromName: e.fromName(stylist.displayName),
    subject: subjects[kind],
    idempotencyKey: emailKey(b, kind),
    attachments: withIcs
      ? [
          {
            filename: e.icsFilename,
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
        what={e.what(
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

/** "Today", "Tomorrow" or "Tue 15 Dec" (Berlin dates). */
function reminderDay(startsAt: Date, now: Date) {
  const d = dateIn(startsAt);
  if (d === dateIn(now)) return e.today;
  if (d === addDays(dateIn(now), 1)) return e.tomorrow;
  return day(startsAt);
}

/** Client email an event sends, or null. */
export function clientEmailFor(v: BookingView, ev: BookingEvent, ctx: Ctx) {
  return clientEmail(v, clientKind(v, ev), ctx);
}

/** S-09: one-line notice to the stylist. Null if the stylist has no email. */
export function stylistNotice(
  v: BookingView,
  ev: BookingEvent,
  { appUrl }: Ctx,
): EmailMessage | null {
  const { booking: b, stylist, client, stylistEmail } = v;
  if (!stylistEmail) return null;
  const st = e.stylist;
  const at = dayTime(b.startsAt);
  const kind =
    ev.type === "booked" && b.status === "pending" ? "requested" : ev.type;
  const subject = st.subject[kind](
    b.serviceName,
    client.name,
    whenSubject(b.startsAt),
  );
  const line =
    ev.type === "changed"
      ? st.line.changed(
          b.serviceName,
          client.name,
          dayTime(ev.previousStartsAt),
          at,
        )
      : st.line[kind as Exclude<typeof kind, "changed">](
          b.serviceName,
          client.name,
          at,
        );
  const details = [
    st.contact(client.email, client.instagramHandle),
    ev.type === "booked" && b.note ? st.note(b.note) : null,
    ev.type === "cancelled" && b.cancelNote ? st.reason(b.cancelNote) : null,
  ].filter((x): x is string => !!x);
  return {
    to: stylistEmail,
    fromName: e.fromName(stylist.displayName),
    subject,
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
  { appUrl, now }: Ctx,
): EmailMessage {
  return {
    to,
    fromName: e.fromName(stylist.displayName),
    subject: e.reconnect.subject,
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
