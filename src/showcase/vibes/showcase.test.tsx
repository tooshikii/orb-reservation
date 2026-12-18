// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { looks } from "./content";
import { VibesShowcase } from "./showcase";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/showcase/vibes",
  useSearchParams: () => new URLSearchParams(),
}));

let reduced = false;
beforeEach(() => {
  reduced = false;
  replace.mockClear();
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  window.matchMedia = ((q: string) => ({
    matches: q.includes("reduce") && reduced,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  // Fly-out runs on the Web Animations API; keep it pending so ghosts are visible.
  HTMLElement.prototype.animate = vi.fn(() => ({
    cancel: () => {},
    onfinish: null,
  })) as unknown as HTMLElement["animate"];
});
afterEach(cleanup);

const progressDone = () => document.querySelectorAll("[data-done]").length;
const topCard = () => screen.getByRole("img", { name: /^Look by/ });

function startSwiping() {
  fireEvent.click(screen.getByRole("button", { name: /Start swiping/ }));
}

describe("VibesShowcase", () => {
  it("buttons and arrow keys advance the deck; last card shows the result", () => {
    render(<VibesShowcase variant="link" looks={looks} />);
    startSwiping();
    expect(topCard().getAttribute("aria-label")).toBe(
      "Look by Sei: Bleach + tone",
    );

    fireEvent.click(screen.getByRole("button", { name: /Into it/ }));
    fireEvent.click(screen.getByRole("button", { name: /Nah/ }));
    fireEvent.keyDown(document, { key: "ArrowRight" });
    fireEvent.keyDown(document, { key: "ArrowLeft" });
    expect(progressDone()).toBe(4);
    expect(topCard().getAttribute("aria-label")).toBe(
      "Look by Constance: Bleach + colour",
    );

    for (let i = 4; i < looks.length; i++)
      fireEvent.keyDown(document, { key: "ArrowLeft" });
    expect(screen.getByRole("heading", { name: "Your vibe." })).toBeTruthy();
    expect(screen.getByText("You're into 2 looks.")).toBeTruthy();
    // Sei (look 1) and Taiga (look 3): tie, Sei liked first.
    expect(screen.getByText("Mostly +SEI looks. Go say hi.")).toBeTruthy();
    const cta = screen.getByRole("link", { name: /Book with Sei/ });
    expect(cta.getAttribute("href")).toBe("/sei");
  });

  it("restart clears likes and returns to the intro", () => {
    render(<VibesShowcase variant="link" looks={looks} />);
    startSwiping();
    for (const _ of looks) fireEvent.keyDown(document, { key: "ArrowLeft" });
    expect(screen.getByText("You're into 0 looks.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Book with/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Swipe again" }));
    expect(screen.getByRole("heading", { name: "Vibes check." })).toBeTruthy();
  });

  it("tone switch swaps visible strings and replaces the URL", () => {
    render(<VibesShowcase variant="link" looks={looks} />);
    const calm = screen.getByRole("button", { name: "Calm" });
    expect(calm.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(calm);
    expect(calm.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("heading", { name: "Your style." })).toBeTruthy();
    expect(screen.getByText("YOUR STYLE")).toBeTruthy();
    expect(replace).toHaveBeenCalledWith("/showcase/vibes?tone=calm", {
      scroll: false,
    });
    fireEvent.click(screen.getByRole("button", { name: /Start/ }));
    expect(screen.getByRole("button", { name: "Save look" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Skip" })).toBeTruthy();
  });

  it("animates a fly-out normally, swaps instantly with reduced motion", () => {
    const { unmount } = render(<VibesShowcase variant="link" looks={looks} />);
    startSwiping();
    fireEvent.click(screen.getByRole("button", { name: /Into it/ }));
    expect(document.querySelectorAll("[data-ghost]")).toHaveLength(1);
    unmount();

    reduced = true;
    render(<VibesShowcase variant="link" looks={looks} />);
    startSwiping();
    fireEvent.click(screen.getByRole("button", { name: /Into it/ }));
    expect(document.querySelectorAll("[data-ghost]")).toHaveLength(0);
    expect(progressDone()).toBe(1);
  });

  it("drag past 100px decides; a short drag springs back", () => {
    render(<VibesShowcase variant="link" looks={looks} />);
    startSwiping();
    // Slow drags (held 200 ms before release): only distance counts.
    vi.useFakeTimers({ toFake: ["Date", "performance"] });
    const drag = (dx: number, holdMs: number) => {
      const card = topCard();
      fireEvent.pointerDown(card, { clientX: 200, pointerId: 1 });
      vi.advanceTimersByTime(50);
      fireEvent.pointerMove(card, { clientX: 200 + dx, pointerId: 1 });
      vi.advanceTimersByTime(holdMs);
      fireEvent.pointerUp(card, { clientX: 200 + dx, pointerId: 1 });
    };
    drag(40, 200);
    expect(progressDone()).toBe(0);
    drag(140, 200);
    expect(progressDone()).toBe(1);
    // A quick 40 px flick (0.8 px/ms) decides too.
    drag(40, 0);
    expect(progressDone()).toBe(2);
    vi.useRealTimers();
  });

  it("booked route: entry, pinned line, Done back to entry", () => {
    render(<VibesShowcase variant="booked" looks={looks} />);
    expect(screen.getByText("BOOKED ✓")).toBeTruthy();
    expect(screen.getByText("↑ Screenshot this ticket.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Let's go/ }));
    startSwiping();
    fireEvent.click(screen.getByRole("button", { name: /Into it/ }));
    for (let i = 1; i < looks.length; i++)
      fireEvent.keyDown(document, { key: "ArrowLeft" });
    expect(
      screen.getByText(
        "Pinned to your booking. Sei sees them before Tue 12 Jan.",
      ),
    ).toBeTruthy();
    const list = screen.getByRole("list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /Done/ }));
    expect(
      screen.getByRole("heading", { name: "Wanna vibes check?" }),
    ).toBeTruthy();
  });
});
