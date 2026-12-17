import { formatManageCode } from "@/domain/booking/manage-code";
/** Instagram profile and DM links. */
export const instagramProfile = (handle: string) =>
  `https://instagram.com/${handle.replace(/^@/, "")}`;
export const instagramDm = (handle: string) =>
  `https://ig.me/m/${handle.replace(/^@/, "")}`;
export const mapLink = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

/** Query string from defined values only. */
export function qs(params: Record<string, string | undefined | null>): string {
  const entries = Object.entries(params).filter(
    (e): e is [string, string] => !!e[1],
  );
  return entries.length ? `?${new URLSearchParams(entries)}` : "";
}

/** `k` on the C2 → C3 link and the C3 form: this time needs the stylist's OK. */
export const ASK = "ask";

/** `href` plus `params`, joined with `?` or `&`. Empty values are left out. */
export function withQuery(
  href: string,
  params: Record<string, string | undefined | null>,
): string {
  const q = qs(params);
  return q && href.includes("?") ? `${href}&${q.slice(1)}` : `${href}${q}`;
}

/** First value of a search param. */
export const one = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

/** `/b/k7m2q-x9prt`: the client's manage page. */
export const managePath = (code: string) => `/b/${formatManageCode(code)}`;
