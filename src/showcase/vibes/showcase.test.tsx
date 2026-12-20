// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { looks } from "./content";
import { DEMO } from "./intro";
import { photoPath } from "./photos";
import { VibesShowcase } from "./showcase";
import { SWIPE } from "./swipe";

const withSrc = looks.map((l) => ({ ...l, src: photoPath(l.id) }));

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
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const progressDone = () => document.querySelectorAll("[data-done]").length;
const topCard = () => screen.getByRole("img", { name: /^Look by/ });

function startSwiping() {
  fireEvent.click(screen.getByRole("button", { name: /Start swiping/ }));
}
/** Fake only clocks and timers; React's own scheduler (setImmediate) stays real. */
const fakeTimers = () =>
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "Date",
      "performance",
    ],
  });
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
/** Button or key, then let the fly-out finish so the deck advances. */
const decide = (fn: () => void) => {
  fn();
  wait(SWIPE.nextAtMs);
};
const yesBtn = () => screen.getByRole("button", { name: "Into it" });
const noBtn = () => screen.getByRole("button", { name: "Nah" });
const key = (k: string) => () => fireEvent.keyDown(document, { key: k });

describe("VibesShowcase", () => {
  it("buttons and arrow keys advance the deck; last card shows the result", () => {
    fakeTimers();
    render(<VibesShowcase variant="link" looks={looks} />);
    startSwiping();
    expect(screen.queryByText("DEMO · NOT SAVED")).toBeNull();
    expect(topCard().getAttribute("aria-label")).toBe(
      "Look by Sei: Bleach + tone",
    );

    decide(() => fireEvent.click(yesBtn()));
    decide(() => fireEvent.click(noBtn()));
    decide(key("ArrowRight"));
    decide(key("ArrowLeft"));
    expect(progressDone()).toBe(4);
    expect(topCard().getAttribute("aria-label")).toBe(
      "Look by Constance: Bleach + colour",
    );

    for (let i = 4; i < looks.length; i++) decide(key("ArrowLeft"));
    expect(screen.getByRole("heading", { name: "Your vibe." })).toBeTruthy();
    expect(screen.getByText("You're into 2 looks.")).toBeTruthy();
    // Sei (look 1) and Taiga (look 3): tie, Sei liked first.
    expect(screen.getByText("Mostly +SEI looks. Go say hi.")).toBeTruthy();
    const cta = screen.getByRole("link", { name: /Book with Sei/ });
    expect(cta.getAttribute("href")).toBe("/sei");
  });

  it("restart clears likes and returns to the intro", () => {
    fakeTimers();
    render(<VibesShowcase variant="link" looks={looks} />);
    startSwiping();
    for (const _ of looks) decide(key("ArrowLeft"));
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
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Skip" })).toBeTruthy();
  });

  it("flies the card out, ignores taps mid-flight, swaps instantly with reduced motion", () => {
    fakeTimers();
    const { unmount } = render(<VibesShowcase variant="link" looks={looks} />);
    startSwiping();
    fireEvent.click(yesBtn());
    expect(topCard().style.transform).toBe("translateX(560px) rotate(20deg)");
    fireEvent.click(noBtn());
    fireEvent.keyDown(document, { key: "ArrowLeft" });
    expect(progressDone()).toBe(0);
    wait(SWIPE.nextAtMs);
    expect(progressDone()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);

    reduced = true;
    render(<VibesShowcase variant="link" looks={looks} />);
    startSwiping();
    fireEvent.click(yesBtn());
    expect(progressDone()).toBe(1);
  });

  it("✕ stops early and shows the result with the likes so far", () => {
    fakeTimers();
    render(<VibesShowcase variant="link" looks={looks} />);
    startSwiping();
    expect(document.body.style.overflow).toBe("hidden");
    decide(() => fireEvent.click(yesBtn()));
    fireEvent.click(
      screen.getByRole("button", { name: "Stop and see results" }),
    );
    expect(screen.getByRole("heading", { name: "Your vibe." })).toBeTruthy();
    expect(screen.getByText("You're into 1 look.")).toBeTruthy();
    expect(document.body.style.overflow).toBe("");
  });

  it("intro demo swipes on its own; pointerdown, Start and unmount clear its timers", () => {
    fakeTimers();
    const front = () =>
      document.querySelector('[data-depth="0"] img')?.getAttribute("alt");
    const { unmount } = render(
      <VibesShowcase variant="link" looks={withSrc} />,
    );
    const first = front();
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    wait(DEMO.firstMs + DEMO.nextAtMs);
    expect(front()).not.toBe(first);
    expect(front()).toBe(looks[1].alt);

    const stage = document
      .querySelector("[data-depth]")
      ?.closest(".relative") as HTMLElement;
    fireEvent.pointerDown(stage);
    expect(vi.getTimerCount()).toBe(0);
    wait(DEMO.everyMs * 2);
    expect(front()).toBe(looks[1].alt);
    unmount();

    const again = render(<VibesShowcase variant="link" looks={withSrc} />);
    wait(1); // flush next/link's idle-callback timer
    expect(vi.getTimerCount()).toBe(1);
    again.unmount();
    expect(vi.getTimerCount()).toBe(0);

    render(<VibesShowcase variant="link" looks={withSrc} />);
    startSwiping();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("reduced motion: no intro demo timer, no finger", () => {
    fakeTimers();
    reduced = true;
    render(<VibesShowcase variant="link" looks={withSrc} />);
    wait(1); // flush next/link's idle-callback timer
    expect(vi.getTimerCount()).toBe(0);
    expect(document.querySelector("[data-demo-hand]")).toBeNull();
    expect(screen.getByRole("heading", { name: "Vibes check." })).toBeTruthy();
    expect(screen.getByText("12 looks · about a minute")).toBeTruthy();
  });

  it("drag past 100px decides; a short drag springs back", () => {
    render(<VibesShowcase variant="link" looks={looks} />);
    startSwiping();
    // Slow drags (held 200 ms before release): only distance counts.
    fakeTimers();
    const drag = (dx: number, holdMs: number) => {
      const card = topCard();
      fireEvent.pointerDown(card, { clientX: 200, pointerId: 1 });
      vi.advanceTimersByTime(50);
      fireEvent.pointerMove(card, { clientX: 200 + dx, pointerId: 1 });
      vi.advanceTimersByTime(holdMs);
      fireEvent.pointerUp(card, { clientX: 200 + dx, pointerId: 1 });
      wait(SWIPE.nextAtMs);
    };
    drag(40, 200);
    expect(progressDone()).toBe(0);
    drag(140, 200);
    expect(progressDone()).toBe(1);
    // A quick 40 px flick (0.8 px/ms) decides too.
    drag(40, 0);
    expect(progressDone()).toBe(2);
    // …but a 20 px flick is too short.
    drag(20, 0);
    expect(progressDone()).toBe(2);
  });

  it("booked route: entry, pinned line, Done back to entry", () => {
    render(<VibesShowcase variant="booked" looks={looks} />);
    expect(screen.getByText("BOOKED ✓")).toBeTruthy();
    expect(screen.getByText("↑ Screenshot this ticket.")).toBeTruthy();
    fakeTimers();
    fireEvent.click(screen.getByRole("button", { name: /Let's go/ }));
    startSwiping();
    decide(() => fireEvent.click(yesBtn()));
    for (let i = 1; i < looks.length; i++) decide(key("ArrowLeft"));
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
