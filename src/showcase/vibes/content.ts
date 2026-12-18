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
  [
    "sei",
    "Bleach + tone",
    "Bleached curls with a red and blue diamond pattern",
  ],
  ["lou", "Colour", "Long straight brunette hair with blonde streaks"],
  ["taiga", "Cut", "Sleek black bob with a long side fringe"],
  ["sei", "Cut + colour", "Black layered cut with a teal-dyed top"],
  ["constance", "Bleach + colour", "Short textured crop, pushed back"],
  ["lou", "Cut", "Ginger buzz cut with a shaved swirl design"],
  ["taiga", "Colour", "Platinum top fading into dark ends"],
  ["sei", "Bleach + tone", "Bleached spiky top with long cornrow braids"],
  ["constance", "Cut", "Auburn shag with a curtain fringe"],
  ["lou", "Bleach + colour", "Chin-length curly brown shag"],
  ["taiga", "Cut + colour", "Long black layers with a heavy fringe"],
  ["sei", "Cut", "Ginger crop with a shaved tribal pattern"],
];

/** Order here = deck order. Works with 8 to 20 looks. */
export const looks: ShowcaseLook[] = raw.map(([stylist, service, alt], i) => ({
  id: `look-${String(i + 1).padStart(2, "0")}`,
  src: null,
  alt: `${alt}, by ${stylists[stylist].name}`,
  stylist,
  service,
}));
