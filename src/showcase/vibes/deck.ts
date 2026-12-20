/** Showcase flow as a pure reducer. State lives in React only; nothing is saved. */

export type Screen = "entry" | "intro" | "swipe" | "result";

export type DeckState = {
  screen: Screen;
  /** Index of the top card. */
  index: number;
  /** Liked look ids, in swipe order. Skips are never kept. */
  liked: string[];
};

export type DeckAction =
  | { type: "intro" }
  | { type: "start" }
  | { type: "decide"; yes: boolean }
  | { type: "stop" }
  | { type: "restart" }
  | { type: "entry" };

export const initialDeck = (screen: Screen): DeckState => ({
  screen,
  index: 0,
  liked: [],
});

/** `lookIds` is the deck order. The last decision moves to the result. */
export function deckReducer(lookIds: readonly string[]) {
  return (s: DeckState, a: DeckAction): DeckState => {
    switch (a.type) {
      case "entry":
        return { ...s, screen: "entry" };
      case "intro":
        return { ...s, screen: "intro" };
      case "start":
        return initialDeck("swipe");
      case "restart":
        return initialDeck("intro");
      case "stop":
        return s.screen === "swipe" ? { ...s, screen: "result" } : s;
      case "decide": {
        if (s.screen !== "swipe" || s.index >= lookIds.length) return s;
        const liked = a.yes ? [...s.liked, lookIds[s.index]] : s.liked;
        const index = s.index + 1;
        return {
          screen: index >= lookIds.length ? "result" : "swipe",
          index,
          liked,
        };
      }
    }
  };
}

/** Stylist with the most likes. Tie: the one whose look was liked first. None if no likes. */
export function majorityStylist(
  liked: readonly { stylist: string }[],
): string | undefined {
  const counts = new Map<string, number>();
  for (const l of liked)
    counts.set(l.stylist, (counts.get(l.stylist) ?? 0) + 1);
  let best: string | undefined;
  for (const [key, n] of counts)
    if (best === undefined || n > (counts.get(best) ?? 0)) best = key;
  return best;
}
