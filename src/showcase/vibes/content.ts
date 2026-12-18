/**
 * Showcase content. Hardcoded, never read from the DB.
 * Photos: drop `public/showcase/vibes/{id}.jpg` (4:5, 1080×1350, < 300 KB). `photos.ts` picks them up at build.
 */

export type AccentKey =
  | "ice"
  | "acid"
  | "bubble"
  | "tangerine"
  | "lilac"
  | "mint";

export type ShowcaseStylist = {
  key: string;
  name: string;
  accent: AccentKey;
  bookingPath?: string;
  instagramUrl?: string;
};

export type ShowcaseLook = {
  id: string;
  src: string | null;
  alt: string;
  stylist: string;
  service: string;
};

export const stylists: Record<string, ShowcaseStylist> = {
  sei: { key: "sei", name: "Sei", accent: "ice", bookingPath: "/sei" },
  lou: { key: "lou", name: "Lou", accent: "bubble" },
  taiga: { key: "taiga", name: "Taiga", accent: "acid" },
  constance: { key: "constance", name: "Constance", accent: "lilac" },
};

/** The stylist of the fake booking, and the page accent on both routes. */
export const host = stylists.sei;

/** Fake booking for the booked route. Example data only. */
export const booking = {
  day: "Tue 12 Jan",
  time: "10:30",
  manageUrl: "orbplus.berlin/b/k7m2q-x9prt",
};

const raw: [stylist: string, service: string, alt: string][] = [
  ["sei", "Bleach + tone", "Bleached short crop with pink tone"],
  ["lou", "Colour", "Glossy copper colour on shoulder-length hair"],
  ["taiga", "Cut", "Textured mullet cut"],
  ["sei", "Cut + colour", "Choppy bob with blue tips"],
  ["constance", "Bleach + colour", "Platinum roots melting into lilac ends"],
  ["lou", "Cut", "Long layers with curtain bangs"],
  ["taiga", "Colour", "Acid green streaks on dark hair"],
  ["sei", "Bleach + tone", "Icy blonde buzz cut"],
  ["constance", "Cut", "Blunt micro fringe"],
  ["lou", "Bleach + colour", "Bubblegum pink waves"],
  ["taiga", "Cut + colour", "Shaggy cut with orange panels"],
  ["sei", "Cut", "Soft pixie cut"],
];

/** Order here = deck order. Works with 8 to 20 looks. */
export const looks: ShowcaseLook[] = raw.map(([stylist, service, alt], i) => ({
  id: `look-${String(i + 1).padStart(2, "0")}`,
  src: null,
  alt: `${alt}, by ${stylists[stylist].name}`,
  stylist,
  service,
}));
