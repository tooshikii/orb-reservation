/** Exact strings from the handoff, one object per tone. Arrows on primary buttons come from the button. */

export type Tone = "playful" | "calm";
export const tones: readonly Tone[] = ["playful", "calm"];

export const toTone = (v: string | null | undefined): Tone =>
  v === "calm" ? "calm" : "playful";

const looksWord = (n: number) => (n === 1 ? "look" : "looks");
const introHint = (n: number) => `${n} looks · about a minute`;

export const copy = {
  playful: {
    headerLabel: "VIBES CHECK",
    entryTitle: "Wanna vibes check?",
    entryBody: (s: string) =>
      `Swipe some ORB looks. ${s} sees what you're into before you come in.`,
    entryButton: "Let's go",
    introTitle: "Vibes check.",
    introBody:
      "Right if you're into it. Left if it's not you. No wrong answers.",
    introHint,
    introButton: "Start swiping",
    /** Action labels; shown in caps, read as words. */
    noLabel: "Nah",
    yesLabel: "Into it",
    yesStamp: "INTO IT",
    noStamp: "NAH",
    swipeHint: "Swipe or tap. Only the looks you're into are kept.",
    resultTitle: "Your vibe.",
    resultCount: (n: number) => `You're into ${n} ${looksWord(n)}.`,
    pinned: (s: string, date: string) =>
      `Pinned to your booking. ${s} sees them before ${date}.`,
    majority: (s: string) => `Mostly +${s.toUpperCase()} looks. Go say hi.`,
    done: "Done",
    bookWith: (s: string) => `Book with ${s}`,
    restart: "Swipe again",
  },
  calm: {
    headerLabel: "YOUR STYLE",
    entryTitle: "Show us your style",
    entryBody: (s: string) =>
      `Pick a few looks you like. ${s} sees them before your visit.`,
    entryButton: "Pick looks",
    introTitle: "Your style.",
    introBody: "Save the looks you like, skip the rest.",
    introHint,
    introButton: "Start",
    noLabel: "Skip",
    yesLabel: "Save",
    yesStamp: "Saved",
    noStamp: "Skipped",
    swipeHint: "Swipe or tap. Only saved looks are kept.",
    resultTitle: "Your picks.",
    resultCount: (n: number) => `You saved ${n} ${looksWord(n)}.`,
    pinned: (s: string, date: string) =>
      `Added to your booking. ${s} sees them before ${date}.`,
    majority: (s: string) => `Most of your picks are by ${s}.`,
    done: "Done",
    bookWith: (s: string) => `Book with ${s}`,
    restart: "Start over",
  },
} satisfies Record<Tone, Record<string, unknown>>;

export type Copy = (typeof copy)[Tone];

/** Tone-independent strings. */
export const shared = {
  demo: "DEMO · NOT SAVED",
  toneGroup: "Wording",
  toneLabel: { playful: "Playful", calm: "Calm" } satisfies Record<
    Tone,
    string
  >,
  bookedLabel: "BOOKED ✓",
  ticketWith: (s: string) => `With +${s}`,
  changeCancel: "Change / cancel",
  screenshot: "↑ Screenshot this ticket.",
  introPlaceholder: "[3 stacked look photos]",
  lookPlaceholder: (id: string) => `[${id} · 4:5 photo, hair in focus]`,
  cardLabel: (s: string, service: string) => `Look by ${s}: ${service}`,
  stop: "Stop and see results",
  title: "Vibes check (showcase)",
};
