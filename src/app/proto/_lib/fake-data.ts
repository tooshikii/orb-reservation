/** Fake salon data for the prototype. No DB. Works on server and client. */

export type ProtoService = {
  id: string;
  name: string;
  durationMin: number;
  gapLengthMin: number | null;
  priceCents: number;
  priceFrom: boolean;
  hidden: boolean;
};

export const STYLIST = {
  slug: "sei",
  displayName: "Sei",
  accent: "ice",
  instagramHandle: "sei.cuts",
};

export const SERVICES: ProtoService[] = [
  {
    id: "haircut",
    name: "Haircut",
    durationMin: 60,
    gapLengthMin: null,
    priceCents: 6000,
    priceFrom: false,
    hidden: false,
  },
  {
    id: "bleach",
    name: "Bleach + toner",
    durationMin: 180,
    gapLengthMin: 45,
    priceCents: 18000,
    priceFrom: true,
    hidden: false,
  },
  {
    id: "fringe",
    name: "Fringe trim",
    durationMin: 15,
    gapLengthMin: null,
    priceCents: 1500,
    priceFrom: false,
    hidden: false,
  },
];

export const serviceById = (id: string) => SERVICES.find((s) => s.id === id);

const pad = (n: number) => String(n).padStart(2, "0");

/** ISO date (yyyy-mm-dd) `n` days from today, local time. */
export function dayFromToday(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

/** Sun and Mon off, like the mockups. */
export const isOff = (date: string) => [0, 1].includes(weekday(date));

const ALL = ["11:00", "11:30", "13:00", "14:30", "15:00", "16:30", "17:30"];

/** Fake free times: a stable pick per day and service. */
export function freeTimes(date: string, serviceId: string) {
  if (isOff(date)) return [];
  const seed = [...`${date}${serviceId}`].reduce(
    (a, c) => a + c.charCodeAt(0),
    0,
  );
  return ALL.filter((_, i) => (seed + i * 3) % 4 !== 0).map((label) => ({
    iso: new Date(`${date}T${label}:00+01:00`).toISOString(),
    label,
  }));
}

/** Five days from `start`, with status for the day chips. */
export function window5(start: string) {
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(`${start}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    const date = d.toISOString().slice(0, 10);
    return { date, status: isOff(date) ? ("off" as const) : ("free" as const) };
  });
}

/** First non-off day from today. */
export function firstFreeDay(): string {
  for (let i = 0; i < 7; i++)
    if (!isOff(dayFromToday(i))) return dayFromToday(i);
  return dayFromToday(0);
}
