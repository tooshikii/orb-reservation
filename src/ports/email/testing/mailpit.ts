/** Reads Mailpit's HTTP API (local dev, int and e2e tests). */
export const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://localhost:8025";

type Summary = { ID: string; Subject: string; To: { Address: string }[] };
export type MailpitMessage = {
  ID: string;
  Subject: string;
  From: { Name: string; Address: string };
  HTML: string;
  Text: string;
  Attachments: { FileName: string; ContentType: string }[];
};

/** Messages to `address`, newest first. */
export async function mailpitInbox(address: string, base = MAILPIT_URL) {
  const res = await fetch(
    `${base}/api/v1/search?query=${encodeURIComponent(`to:"${address}"`)}`,
  );
  if (!res.ok) throw new Error(`Mailpit ${res.status}`);
  return ((await res.json()) as { messages: Summary[] }).messages;
}

export async function mailpitMessage(id: string, base = MAILPIT_URL) {
  const res = await fetch(`${base}/api/v1/message/${id}`);
  if (!res.ok) throw new Error(`Mailpit ${res.status}`);
  return (await res.json()) as MailpitMessage;
}
