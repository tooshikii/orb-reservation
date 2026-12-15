import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@/messages/en";
import { nextLine } from "./_components/teaser-logo";
import Home from "./page";

const motionCss = readFileSync(
  path.resolve(import.meta.dirname, "motion.css"),
  "utf8",
);

describe("teaser home /", () => {
  const html = renderToStaticMarkup(<Home />);

  it("renders the headline, Instagram link and logo button", () => {
    expect(html).toMatch(/<h1[^>]*>Something fun is coming\.<\/h1>/);
    expect(html).toMatch(
      /<a href="https:\/\/www\.instagram\.com\/orb\.plus\/"[^>]*>DM us on Instagram<\/a>/,
    );
    expect(html).toMatch(/<button type="button" aria-label="Make Orb\+ jump"/);
  });

  it("reuses the loader logotype: four hopping letters", () => {
    expect(html.match(/class="orb-hop"/g)).toHaveLength(4);
    for (const ch of ["O", "r", "b", "+"]) expect(html).toContain(`>${ch}<`);
  });

  it("shows the default subline in a polite live region", () => {
    expect(html).toMatch(
      /<p aria-live="polite"[^>]*>A new way to book is on its way\. Until then, slide into our DMs\.<\/p>/,
    );
  });

  it("logo taps cycle through all 5 lines and wrap", () => {
    const seen: string[] = [];
    let i = 0;
    for (let n = 0; n < 6; n++) {
      seen.push(t.teaser.lines[i]);
      i = nextLine(i);
    }
    expect(seen).toEqual([
      "A new way to book is on its way. Until then, slide into our DMs.",
      "Patience. Your hair is growing anyway.",
      "Stop poking. It tickles.",
      "Nope, still not ready. Soon, promise.",
      "Okay okay. You can book by DM for now.",
      "A new way to book is on its way. Until then, slide into our DMs.",
    ]);
  });

  it("stops the big jump under reduced motion", () => {
    const rm = motionCss.slice(
      motionCss.indexOf("@media (prefers-reduced-motion: reduce)"),
    );
    expect(rm).toMatch(
      /\.orb-big \.orb-hop:last-child[^{]*\{[^}]*animation:\s*none/,
    );
  });
});
