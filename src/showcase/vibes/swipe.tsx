"use client";

import {
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { type ShowcaseLook, stylists } from "./content";
import type { Copy, Tone } from "./copy";
import { shared } from "./copy";
import { LookPhoto, StylistTag } from "./look-parts";

const DECIDE_PX = 100;
const DECIDE_VELOCITY = 0.5; // px/ms
const FLY_PX = 520;
const FLY_MS = 260;
const SPRING_MS = 180;

const tilt = (tone: Tone, reduced: boolean, dx: number) =>
  tone === "calm" || reduced ? 0 : dx / 18;
const stampOpacity = (v: number) => Math.max(0, Math.min(1, v / 90));

type Ghost = { look: ShowcaseLook; yes: boolean; dx: number; key: number };

/**
 * V2: progress, deck, two buttons, hint. Drag, buttons and arrow keys decide.
 * A decision advances the deck at once; the old card flies out as a ghost on top,
 * so buttons stay usable mid-animation and a card is never decided twice.
 */
export function SwipeScreen({
  looks,
  index,
  tone,
  c,
  reduced,
  onDecide,
}: {
  looks: readonly ShowcaseLook[];
  index: number;
  tone: Tone;
  c: Copy;
  reduced: boolean;
  onDecide: (yes: boolean) => void;
}) {
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const seq = useRef(0);

  const decide = useCallback(
    (yes: boolean, dx = 0) => {
      const look = looks[index];
      if (!look) return;
      if (!reduced)
        setGhosts((g) => [...g, { look, yes, dx, key: seq.current++ }]);
      onDecide(yes);
    },
    [looks, index, reduced, onDecide],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") decide(true);
      if (e.key === "ArrowLeft") decide(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [decide]);

  const top = looks[index];
  const under = looks[index + 1];
  const preload = looks[index + 2];

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-3.5">
      <div aria-hidden className="flex gap-1">
        {looks.map((l, i) => (
          <i
            key={l.id}
            data-done={i < index || undefined}
            className={`h-1 flex-1 rounded-sm ${i < index ? "bg-ink" : "bg-wall"}`}
          />
        ))}
      </div>

      <div aria-live="polite" className="relative min-h-[360px] flex-1">
        {preload && (
          <div aria-hidden className="absolute inset-0 opacity-0">
            <Card look={preload} tone={tone} c={c} />
          </div>
        )}
        {under && (
          <div
            aria-hidden
            className="absolute inset-0 translate-y-[10px] scale-[.96] transition-transform duration-200 ease-out"
          >
            <Card look={under} tone={tone} c={c} />
          </div>
        )}
        {top && (
          <TopCard
            key={top.id}
            look={top}
            tone={tone}
            c={c}
            reduced={reduced}
            priority={index === 0}
            onDecide={decide}
          />
        )}
        {ghosts.map((g) => (
          <FlyOut
            key={g.key}
            ghost={g}
            tone={tone}
            c={c}
            onDone={() =>
              setGhosts((all) => all.filter((x) => x.key !== g.key))
            }
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => decide(false)}
          className="tap flex h-button items-center justify-center whitespace-pre rounded-pill line font-bold text-body hover:bg-surface"
        >
          {c.noButton}
        </button>
        <button
          type="button"
          onClick={() => decide(true)}
          className={`tap flex h-button items-center justify-center whitespace-pre rounded-pill line font-bold text-body ${tone === "calm" ? "bg-accent text-ink" : "bg-ink text-paper hover:bg-muted"}`}
        >
          {c.yesButton}
        </button>
      </div>
      <p className="m-0 text-center text-muted text-small">{c.swipeHint}</p>
    </section>
  );
}

/** Card face: photo, stamps, bottom gradient with service and stylist tag. */
function Card({
  look,
  tone,
  c,
  priority,
  stamps,
}: {
  look: ShowcaseLook;
  tone: Tone;
  c: Copy;
  priority?: boolean;
  stamps?: {
    yes?: React.Ref<HTMLDivElement>;
    no?: React.Ref<HTMLDivElement>;
    show?: "yes" | "no";
  };
}) {
  const stylist = stylists[look.stylist];
  const stamp =
    tone === "calm"
      ? "rounded-pill border-[1.5px] px-3.5 py-2 font-bold text-body"
      : "rounded-[14px] border-[3px] px-3.5 py-1.5 font-display text-[26px]";
  const turn = (deg: string) => (tone === "calm" ? "" : deg);
  return (
    <div className="absolute inset-0 overflow-hidden rounded-card line bg-wall">
      <LookPhoto
        look={look}
        label={shared.lookPlaceholder(look.id)}
        priority={priority}
      />
      <div
        ref={stamps?.yes}
        style={{ opacity: stamps?.show === "yes" ? 1 : 0 }}
        className={`pointer-events-none absolute top-[22px] left-[18px] border-ink bg-accent ${stamp} ${turn("-rotate-10")}`}
      >
        {c.yesStamp}
      </div>
      <div
        ref={stamps?.no}
        style={{ opacity: stamps?.show === "no" ? 1 : 0 }}
        className={`pointer-events-none absolute top-[22px] right-[18px] border-ink bg-paper ${stamp} ${turn("rotate-10")}`}
      >
        {c.noStamp}
      </div>
      <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-2 bg-[linear-gradient(transparent,rgb(242_242_239/0.92)_40%)] p-3.5">
        <span className="w-full font-bold text-body">{look.service}</span>
        <StylistTag stylist={stylist} />
      </div>
    </div>
  );
}

/** Draggable top card. Pointer events only; `touch-action: none` on the card alone. */
function TopCard({
  look,
  tone,
  c,
  reduced,
  priority,
  onDecide,
}: {
  look: ShowcaseLook;
  tone: Tone;
  c: Copy;
  reduced: boolean;
  priority: boolean;
  onDecide: (yes: boolean, dx: number) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const yes = useRef<HTMLDivElement>(null);
  const no = useRef<HTMLDivElement>(null);
  const drag = useRef({ on: false, x0: 0, dx: 0, lastX: 0, lastT: 0, vx: 0 });

  const paint = (dx: number) => {
    if (el.current)
      el.current.style.transform = dx
        ? `translateX(${dx}px) rotate(${tilt(tone, reduced, dx)}deg)`
        : "";
    if (yes.current) yes.current.style.opacity = String(stampOpacity(dx));
    if (no.current) no.current.style.opacity = String(stampOpacity(-dx));
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer already gone (or synthetic): drag still works without capture.
    }
    drag.current = {
      on: true,
      x0: e.clientX,
      dx: 0,
      lastX: e.clientX,
      lastT: e.timeStamp,
      vx: 0,
    };
    e.currentTarget.style.transition = "none";
  };

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.on) return;
    // Floor dt at one frame so coalesced events don't spike the velocity.
    d.vx = (e.clientX - d.lastX) / Math.max(e.timeStamp - d.lastT, 16);
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    d.dx = e.clientX - d.x0;
    paint(d.dx);
  };

  const end = (e: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d.on) return;
    d.on = false;
    const vx = e.timeStamp - d.lastT > 100 ? 0 : d.vx;
    const fast =
      Math.abs(vx) > DECIDE_VELOCITY && Math.sign(vx) === Math.sign(d.dx);
    if (!cancelled && d.dx !== 0 && (Math.abs(d.dx) > DECIDE_PX || fast)) {
      onDecide(d.dx > 0, d.dx);
      return;
    }
    e.currentTarget.style.transition = reduced
      ? "none"
      : `transform ${SPRING_MS}ms ease-out`;
    paint(0);
  };

  return (
    <div
      ref={el}
      role="img"
      aria-label={shared.cardLabel(stylists[look.stylist].name, look.service)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => end(e, false)}
      onPointerCancel={(e) => end(e, true)}
      className="absolute inset-0 cursor-grab touch-none select-none transition-transform duration-200 ease-out will-change-transform active:cursor-grabbing"
    >
      <Card
        look={look}
        tone={tone}
        c={c}
        priority={priority}
        stamps={{ yes, no }}
      />
    </div>
  );
}

/** A decided card flying out: ±520px in 260ms (playful tilts ±18°, calm fades). */
function FlyOut({
  ghost,
  tone,
  c,
  onDone,
}: {
  ghost: Ghost;
  tone: Tone;
  c: Copy;
  onDone: () => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  // Frozen at mount: a tone change mid-flight doesn't restart the fly-out.
  const start = useRef({ ghost, tone });

  useLayoutEffect(() => {
    const { ghost, tone } = start.current;
    const node = el.current;
    const sign = ghost.yes ? 1 : -1;
    const from = `translateX(${ghost.dx}px) rotate(${tilt(tone, false, ghost.dx)}deg)`;
    const to = `translateX(${sign * FLY_PX}px) rotate(${tone === "calm" ? 0 : sign * 18}deg)`;
    if (!node?.animate) {
      done.current();
      return;
    }
    const a = node.animate(
      [
        { transform: from, opacity: 1 },
        { transform: to, opacity: tone === "calm" ? 0 : 1 },
      ],
      { duration: FLY_MS, easing: "ease-out", fill: "forwards" },
    );
    a.onfinish = () => done.current();
    return () => a.cancel();
  }, []);

  return (
    <div
      ref={el}
      aria-hidden
      data-ghost
      className="pointer-events-none absolute inset-0"
    >
      <Card
        look={ghost.look}
        tone={tone}
        c={c}
        stamps={{ show: ghost.yes ? "yes" : "no" }}
      />
    </div>
  );
}
