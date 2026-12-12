/** Stylist emails: booking notice (S-09, one line per event), calendar reconnect, invite (A1). */
import { Text } from "@react-email/components";
import { t } from "@/messages/en";
import { Layout, PrimaryButton, Space, text } from "./layout";

export function StylistNotice(p: {
  appUrl: string;
  stylistName: string;
  /** The event line, e.g. "New: Cut · Lena · Tue 15 Dec, 16:00". */
  line: string;
  /** Contact, note, reason: one short line each. */
  details: string[];
  manageUrl: string;
}) {
  return (
    <Layout
      preview={p.line}
      headline={p.line}
      appUrl={p.appUrl}
      footer={t.email.stylist.footer}
    >
      {p.details.map((d) => (
        <Text key={d} style={text}>
          {d}
        </Text>
      ))}
      <Space />
      <PrimaryButton href={p.manageUrl}>{t.email.stylist.open}</PrimaryButton>
    </Layout>
  );
}

export function ReconnectEmail(p: {
  appUrl: string;
  stylistName: string;
  signInUrl: string;
}) {
  const r = t.email.reconnect;
  return (
    <Layout
      preview={r.subject}
      headline={r.headline(p.stylistName)}
      appUrl={p.appUrl}
      footer={r.footer}
    >
      <Text style={text}>{r.body}</Text>
      <Space />
      <PrimaryButton href={p.signInUrl}>{r.signIn}</PrimaryButton>
    </Layout>
  );
}

export function InviteEmail(p: {
  appUrl: string;
  name: string;
  signInUrl: string;
}) {
  const r = t.email.invite;
  return (
    <Layout
      preview={r.subject}
      headline={r.headline(p.name)}
      appUrl={p.appUrl}
      footer={r.footer}
    >
      <Text style={text}>{r.body}</Text>
      <Space />
      <PrimaryButton href={p.signInUrl}>{r.signIn}</PrimaryButton>
    </Layout>
  );
}
