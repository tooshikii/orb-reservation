import { describe, expect, it } from "vitest";
import { looks } from "./content";
import { copy } from "./copy";
import { deckReducer, initialDeck, majorityStylist } from "./deck";
import { photoPath, withPhotos } from "./photos";

const ids = ["a", "b", "c"];
const reduce = deckReducer(ids);

describe("deck reducer", () => {
  it("yes keeps the look, no skips it", () => {
    let s = reduce(initialDeck("intro"), { type: "start" });
    s = reduce(s, { type: "decide", yes: true });
    s = reduce(s, { type: "decide", yes: false });
    expect(s).toEqual({ screen: "swipe", index: 2, liked: ["a"] });
  });

  it("last card moves to the result; extra decisions are ignored", () => {
    let s = initialDeck("swipe");
    for (const yes of [true, false, true])
      s = reduce(s, { type: "decide", yes });
    expect(s).toEqual({ screen: "result", index: 3, liked: ["a", "c"] });
    expect(reduce(s, { type: "decide", yes: true })).toBe(s);
  });

  it("restart clears likes and goes to the intro", () => {
    const s = reduce(
      { screen: "result", index: 3, liked: ["a"] },
      { type: "restart" },
    );
    expect(s).toEqual({ screen: "intro", index: 0, liked: [] });
  });

  it("start always begins a fresh deck", () => {
    const s = reduce(
      { screen: "intro", index: 2, liked: ["a"] },
      { type: "start" },
    );
    expect(s).toEqual({ screen: "swipe", index: 0, liked: [] });
  });

  it("stop ends the deck early and keeps likes", () => {
    let s = reduce(initialDeck("swipe"), { type: "decide", yes: true });
    s = reduce(s, { type: "stop" });
    expect(s).toEqual({ screen: "result", index: 1, liked: ["a"] });
    expect(reduce(initialDeck("intro"), { type: "stop" }).screen).toBe("intro");
  });

  it("done returns to the entry", () => {
    expect(reduce(initialDeck("result"), { type: "entry" }).screen).toBe(
      "entry",
    );
  });
});

describe("majorityStylist", () => {
  const l = (stylist: string) => ({ stylist });

  it("most likes wins", () => {
    expect(majorityStylist([l("lou"), l("sei"), l("sei")])).toBe("sei");
  });

  it("tie: the stylist liked first", () => {
    expect(majorityStylist([l("taiga"), l("sei"), l("sei"), l("taiga")])).toBe(
      "taiga",
    );
  });

  it("no likes: none", () => {
    expect(majorityStylist([])).toBeUndefined();
  });
});

describe("copy", () => {
  it("both tones have the same keys", () => {
    expect(Object.keys(copy.calm).sort()).toEqual(
      Object.keys(copy.playful).sort(),
    );
  });

  it("avoids match, hot, ❤️, 🔥, rate", () => {
    const all = (["playful", "calm"] as const)
      .flatMap((t) =>
        Object.values(copy[t]).map((v) =>
          typeof v === "function"
            ? (v as (...a: unknown[]) => string)("Sei", "Tue")
            : v,
        ),
      )
      .join(" ");
    expect(all).not.toMatch(/\bmatch|\bhot\b|❤️|🔥|\brate\b/i);
  });

  it("plural count line", () => {
    expect(copy.playful.resultCount(1)).toBe("You're into 1 look.");
    expect(copy.calm.resultCount(5)).toBe("You saved 5 looks.");
  });
});

describe("content and photos", () => {
  it("12 looks, each with alt text and a known stylist", () => {
    expect(looks).toHaveLength(12);
    for (const look of looks) {
      expect(look.alt).toMatch(/, by \w+$/);
      expect(look.src).toBeNull();
    }
  });

  it("a JPG in public/showcase/vibes/ swaps in for its look only", () => {
    const out = withPhotos(looks, (url) => url === photoPath("look-02"));
    expect(out[1].src).toBe("/showcase/vibes/look-02.jpg");
    expect(out.filter((l) => l.src)).toHaveLength(1);
  });
});
