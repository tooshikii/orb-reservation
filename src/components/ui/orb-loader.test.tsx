import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OrbLoader } from "./orb-loader";

const motionCss = readFileSync(
  path.resolve(import.meta.dirname, "../../app/motion.css"),
  "utf8",
);

describe("OrbLoader", () => {
  it("is a polite status with a visible label and hidden letters", () => {
    const html = renderToStaticMarkup(
      <OrbLoader size="page" label="Finding free times" />,
    );
    expect(html).toMatch(/^<output[^>]*aria-live="polite"/);
    expect(html).toContain("Finding free times");
    expect(html).toMatch(
      /<span aria-hidden="true"[^>]*>(<span[^>]*>.<\/span>){4}<\/span>/,
    );
    for (const ch of ["O", "r", "b", "+"]) expect(html).toContain(`>${ch}<`);
  });

  it("defaults the label to Loading and adds the slow line at slowAfterMs", () => {
    const html = renderToStaticMarkup(
      <OrbLoader size="page" slowAfterMs={5000} />,
    );
    expect(html).toContain("Loading");
    expect(html).toContain("Still working… the connection is slow.");
    expect(html).toContain("animation-delay:5000ms");
  });

  it("inline size can hide the label for screen readers only", () => {
    const html = renderToStaticMarkup(
      <OrbLoader size="inline" label="Booking" hideLabel />,
    );
    expect(html).toContain('class="sr-only"');
    expect(html).toContain("text-small");
    expect(html).not.toContain("Still working");
  });

  it("stops the hop under reduced motion (static logotype)", () => {
    const rm = motionCss.slice(
      motionCss.indexOf("@media (prefers-reduced-motion: reduce)"),
    );
    // :last-child too, or its animation-name keeps the + spinning.
    expect(rm).toMatch(/\.orb-hop:last-child[^{]*\{[^}]*animation:\s*none/);
  });
});
