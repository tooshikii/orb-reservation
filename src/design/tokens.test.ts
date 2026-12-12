import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import tokens from "../../design/tokens/tokens.json";

const css = readFileSync(
  path.resolve(import.meta.dirname, "../app/globals.css"),
  "utf8",
).toLowerCase();

describe("globals.css matches design tokens", () => {
  it.each(Object.entries(tokens.color))("color %s", (name, hex) => {
    expect(css).toContain(`--color-${name}: ${hex.toLowerCase()};`);
  });

  it.each(
    Object.entries(tokens.accent).filter(([k]) => k !== "$comment"),
  )("accent %s", (name, hex) => {
    expect(css).toMatch(
      new RegExp(
        `\\[data-accent="${name}"\\][^}]*--accent: ${hex.toLowerCase()};`,
      ),
    );
  });

  it.each(Object.entries(tokens.size))("size %s", (name, px) => {
    const key =
      { tapMin: "tap", primaryButton: "button", dayChip: "chip" }[name] ?? name;
    expect(css).toContain(`--spacing-${key}: ${px}px;`);
  });

  it("page margin", () => {
    expect(css).toContain(`--spacing-page: ${tokens.pageMargin}px;`);
  });

  it.each(Object.entries(tokens.fontSize))("font size %s", (name, px) => {
    expect(css).toContain(`--text-${name}: ${px}px;`);
  });
});
