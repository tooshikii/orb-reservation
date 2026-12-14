import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Toast } from "./toast";

describe("Toast", () => {
  it("is a bottom ink pill alert with ! and a dismiss button", () => {
    const html = renderToStaticMarkup(<Toast message="Moved." />);
    expect(html).toMatch(/^<div role="alert"[^>]*data-toast/);
    expect(html).toContain("bottom-5");
    expect(html).toContain("bg-ink");
    expect(html).toContain(">!<");
    expect(html).toContain("Moved.");
    expect(html).toContain('aria-label="Dismiss"');
    expect(html).not.toContain("Try again");
  });

  it("offers Try again when given a retry", () => {
    const html = renderToStaticMarkup(
      <Toast
        message="Couldn't hide Cut."
        onRetry={() => {}}
        onClose={() => {}}
      />,
    );
    expect(html).toContain("Try again");
  });
});
