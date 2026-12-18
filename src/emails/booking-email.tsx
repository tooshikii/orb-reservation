/** Client emails: confirmation (C5), request sent / approved / declined / expired, changed, cancelled, reminder. One layout. */
import { Link, Text } from "@react-email/components";
import { t } from "@/messages/en";
import {
  AccentCard,
  colors,
  FooterLink,
  Layout,
  PrimaryButton,
  SecondaryButton,
  Space,
  text,
} from "./layout";

export type BookingEmailKind =
  | "confirmation"
  | "requested"
  | "changed"
  | "cancelled"
  | "reminder"
  | "approved"
  | "declined"
  | "expired";

/** Kinds where the time is gone: struck time, "book another" instead of change/cancel. */
const ENDED: ReadonlySet<BookingEmailKind> = new Set([
  "cancelled",
  "declined",
  "expired",
]);

export type BookingEmailProps = {
  kind: BookingEmailKind;
  appUrl: string;
  accent: string;
  clientName: string;
  stylistName: string;
  /** "+SEI". */
  stylistTitle: string;
  /** "Tue 15 Dec, 16:00". */
  when: string;
  /** "Cut · about 1 h · €60". */
  what: string;
  address: string;
  mapUrl: string;
  directions: string;
  manageUrl: string;
  icsUrl: string;
  stylistPageUrl: string;
  privacyUrl: string;
  cutoffHours: number;
  pendingHours: number;
};

export function BookingEmail(p: BookingEmailProps) {
  const e = t.email;
  const headline = e.headline[p.kind](p.clientName, p.stylistTitle);
  const cancelled = ENDED.has(p.kind);
  return (
    <Layout
      preview={`${p.when} · ${p.what}`}
      headline={headline}
      appUrl={p.appUrl}
      footer={
        <>
          {e.footer}{" "}
          <FooterLink href={p.privacyUrl}>{e.privacyNotice}</FooterLink>
        </>
      }
    >
      <AccentCard accent={p.accent}>
        <b style={cancelled ? { textDecoration: "line-through" } : undefined}>
          {p.when}
        </b>
        <br />
        {p.what}
        <br />
        {p.address} ·{" "}
        <Link
          href={p.mapUrl}
          style={{ color: colors.ink, textDecoration: "underline" }}
        >
          {t.common.map}
        </Link>
      </AccentCard>
      <Space />
      {cancelled ? (
        <>
          <Text style={text}>
            {p.kind === "declined"
              ? e.declinedBody(p.stylistName)
              : p.kind === "expired"
                ? e.expiredBody(p.stylistName)
                : e.cancelledBody}
          </Text>
          <Space />
          <PrimaryButton href={p.stylistPageUrl}>{e.bookAnother}</PrimaryButton>
        </>
      ) : (
        <>
          {p.kind === "requested" && (
            <>
              <Text style={{ ...text, fontWeight: 700 }}>
                {e.confirmsWithin(p.stylistName, p.pendingHours)}
              </Text>
              <Space h={12} />
            </>
          )}
          {p.directions && (
            <>
              <Text style={text}>{p.directions}</Text>
              <Space />
            </>
          )}
          <PrimaryButton href={p.manageUrl}>{e.changeOrCancel}</PrimaryButton>
          <Space h={12} />
          <SecondaryButton href={p.icsUrl}>{e.addToCalendar}</SecondaryButton>
          <Space />
          <Text style={text}>{e.cutoff(p.cutoffHours, p.stylistName)}</Text>
        </>
      )}
    </Layout>
  );
}
