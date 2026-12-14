import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SubmitButton } from "./submit-button";

describe("SubmitButton (L3)", () => {
  it("idle: label and arrow, greys out only when not allowed", () => {
    const html = renderToStaticMarkup(
      <SubmitButton pending={false} pendingLabel="Booking…">
        Book it
      </SubmitButton>,
    );
    expect(html).toContain("Book it");
    expect(html).toContain("→");
    expect(html).toContain("disabled:bg-muted");
    expect(html).not.toContain("Booking…");
    expect(html).not.toMatch(/ disabled=""/);
  });

  it("pending: disabled at once, stays ink, verb + loader after 300 ms", () => {
    const html = renderToStaticMarkup(
      <SubmitButton pending pendingLabel="Booking…">
        Book it
      </SubmitButton>,
    );
    expect(html).toMatch(/ disabled=""/);
    expect(html).toContain("disabled:bg-ink");
    expect(html).not.toContain("disabled:bg-muted");
    expect(html).toMatch(/class="[^"]*before-300[^"]*">Book it/);
    expect(html).toMatch(/class="[^"]*after-300[^"]*">Booking…/);
    expect(html).toContain("orb-loader");
  });

  it("secondary look for small forms (C4b Add, A1 Invite)", () => {
    const html = renderToStaticMarkup(
      <SubmitButton look="secondary" pending pendingLabel="Adding…">
        Add
      </SubmitButton>,
    );
    expect(html).toContain("line");
    expect(html).toContain("Adding…");
  });
});
