"use client";

import {
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { type ShowcaseLook, stylists } from "./content";
import type { Copy, Tone } from "./copy";
import { shared } from "./copy";
import { LookPhoto, Stamps, StylistTag } from "./look-parts";

/** Swipe physics and timings (HANDOFF-round2.md §2). */
export const SWIPE = {
  decidePx: 100,
  decideVelocity: 0.5, // px/ms
  flickMinPx: 30,
  flyPx: 560,
  flyDeg: 20,
  flyMs: 260,
  nextAtMs: 250,
  riseMs: 260,
  springMs: 180,
} as const;

const tilt = (tone: Tone, reduced: boolean, dx: number) =>
  tone === "calm" || reduced ? 0 : dx / 18;
const stampOpacity = (v: number) => Math.max(0, Math.min(1, v / 90));

type Flying = { yes: boolean };

/** Safe-area-aware offset: `calc(px + env(safe-area-inset-side))`. */
const safe = (px: number, side: "top" | "bottom" | "left" | "right") =>
  `calc(${px}px + env(safe-area-inset-${side}))`;

/**
 * V2: full-screen deck over everything. Drag, the round buttons and arrow keys decide.
 * The front card flies out; the deck advances at 250 ms. Decisions mid-flight are ignored.
 */
export function SwipeScreen({
  looks,
  index,
  tone,
  c,
  reduced,
  toneSwitch,
  onDecide,
  onStop,
}: {
  looks: readonly ShowcaseLook[];
  index: number;
  tone: Tone;
  c: Copy;
  reduced: boolean;
  toneSwitch: ReactNode;
  onDecide: (yes: boolean) => void;
  onStop: () => void;
}) {
  const [flying, setFlying] = useState<Flying | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Lock page scroll while the deck covers it.
  useEffect(() => {
    const { style } = document.body;
    const prev = style.overflow;
    style.overflow = "hidden";
    return () => {
      style.overflow = prev;
    };
  }, []);

  const decide = useCallback(
    (yes: boolean) => {
      if (flying || !looks[index]) return;
      if (reduced) {
        onDecide(yes);
        return;
      }
      setFlying({ yes });
      timer.current = setTimeout(() => {
        setFlying(null);
        onDecide(yes);
      }, SWIPE.nextAtMs);
    },
    [flying, looks, index, reduced, onDecide],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") decide(true);
      if (e.key === "ArrowLeft") decide(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [decide]);

  // Front, next, and one more to preload (2 ahead). Painted back to front.
  const cards = looks.slice(index, index + 3);

  return (
    <section
      aria-label={c.headerLabel}
      className="fixed inset-0 z-20 overscroll-none bg-ink"
    >
      <div className="relative mx-auto h-full max-w-[430px]">
        <div
          aria-live="polite"
          className="absolute"
          style={{
            top: safe(8, "top"),
            bottom: safe(8, "bottom"),
            left: safe(8, "left"),
            right: safe(8, "right"),
          }}
        >
          {cards
            .map((look, d) => (
              <DeckCard
                key={look.id}
                look={look}
                depth={d}
                tone={tone}
                c={c}
                reduced={reduced}
                flying={d === 0 ? flying : null}
                rising={d === 1 && flying !== null}
                priority={index === 0 && d === 0}
                onDecide={decide}
              />
            ))
            .reverse()}
        </div>

        <div
          aria-hidden
          className="absolute z-[22] flex gap-1"
          style={{
            top: safe(16, "top"),
            left: safe(18, "left"),
            right: safe(18, "right"),
          }}
        >
          {looks.map((l, i) => (
            <i
              key={l.id}
              data-done={i < index || undefined}
              className={`h-[3px] flex-1 rounded-sm ${i < index ? "bg-paper" : "bg-paper/40"}`}
            />
          ))}
        </div>

        <div
          className="absolute z-[22] flex items-center justify-between"
          style={{
            top: safe(28, "top"),
            left: safe(14, "left"),
            right: safe(14, "right"),
          }}
        >
          <div className="flex items-center gap-2 rounded-pill bg-ink/55 py-1 pr-1 pl-3 text-[12px] text-paper tracking-[0.12em] backdrop-blur-[6px]">
            <span aria-hidden>DEMO</span>
            {toneSwitch}
          </div>
          <button
            type="button"
            aria-label={shared.stop}
            onClick={onStop}
            className="grid size-10 place-items-center rounded-full bg-ink/55 text-[18px] text-paper backdrop-blur-[6px]"
          >
            <span aria-hidden>✕</span>
          </button>
        </div>

        <div
          className="absolute inset-x-0 z-[22] flex justify-center gap-7"
          style={{ bottom: safe(34, "bottom") }}
        >
          <ActionButton label={c.noLabel} onClick={() => decide(false)}>
            ✕
          </ActionButton>
          <ActionButton label={c.yesLabel} yes onClick={() => decide(true)}>
            ✓
          </ActionButton>
        </div>
        <p className="sr-only">{c.swipeHint}</p>
      </div>
    </section>
  );
}

/** 68 px round button with a caps label under it. */
function ActionButton({
  label,
  yes = false,
  onClick,
  children,
}: {
  label: string;
  yes?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <span className="relative grid justify-items-center">
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className={`grid size-[68px] place-items-center rounded-full border-2 border-ink font-bold text-[28px] text-ink shadow-[0_6px_18px_rgb(0_0_0/0.35)] ${yes ? "bg-accent" : "bg-paper"}`}
      >
        <span aria-hidden>{children}</span>
      </button>
      <span
        aria-hidden
        className="absolute -bottom-[22px] whitespace-nowrap text-[12px] text-paper uppercase tracking-[0.1em]"
      >
        {label}
      </span>
    </span>
  );
}

/**
 * One deck card. Depth 0 = front (draggable), 1 = next (scale .95, rises to 1 while the front flies),
 * 2 = preload (invisible). Keyed by look, so a card keeps its photo as it moves up.
 */
function DeckCard({
  look,
  depth,
  tone,
  c,
  reduced,
  flying,
  rising,
  priority,
  onDecide,
}: {
  look: ShowcaseLook;
  depth: number;
  tone: Tone;
  c: Copy;
  reduced: boolean;
  flying: Flying | null;
  rising: boolean;
  priority: boolean;
  onDecide: (yes: boolean) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const yes = useRef<HTMLDivElement>(null);
  const no = useRef<HTMLDivElement>(null);
  const drag = useRef({ on: false, x0: 0, dx: 0, lastX: 0, lastT: 0, vx: 0 });
  const front = depth === 0;
  const calm = tone === "calm";

  const paint = (dx: number) => {
    if (el.current)
      el.current.style.transform = dx
        ? `translateX(${dx}px) rotate(${tilt(tone, reduced, dx)}deg)`
        : "";
    if (yes.current) yes.current.style.opacity = String(stampOpacity(dx));
    if (no.current) no.current.style.opacity = String(stampOpacity(-dx));
  };

  // Fly out from wherever the drag left it.
  useLayoutEffect(() => {
    const node = el.current;
    if (!flying || !node) return;
    const sign = flying.yes ? 1 : -1;
    node.style.transition = `transform ${SWIPE.flyMs}ms ease-out, opacity ${SWIPE.flyMs}ms ease-out`;
    node.style.transform = `translateX(${sign * SWIPE.flyPx}px) rotate(${calm ? 0 : sign * SWIPE.flyDeg}deg)`;
    if (calm) node.style.opacity = "0";
    if (yes.current) yes.current.style.opacity = flying.yes ? "1" : "0";
    if (no.current) no.current.style.opacity = flying.yes ? "0" : "1";
  }, [flying, calm]);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!front || flying) return;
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
    const far = Math.abs(d.dx) > SWIPE.decidePx;
    const fast =
      Math.abs(vx) > SWIPE.decideVelocity &&
      Math.sign(vx) === Math.sign(d.dx) &&
      Math.abs(d.dx) >= SWIPE.flickMinPx;
    if (!cancelled && d.dx !== 0 && (far || fast)) {
      onDecide(d.dx > 0);
      return;
    }
    e.currentTarget.style.transition = reduced
      ? "none"
      : `transform ${SWIPE.springMs}ms ease-out`;
    paint(0);
  };

  const stylist = stylists[look.stylist];
  // Depth 0's transform is owned by drag/fly code; React only styles the cards behind it.
  const style =
    depth === 0
      ? undefined
      : {
          transform: rising ? "scale(1)" : "scale(.95)",
          transition:
            rising && !reduced
              ? `transform ${SWIPE.riseMs}ms ease-out`
              : undefined,
          opacity: depth === 2 ? 0 : undefined,
        };

  return (
    <div
      ref={el}
      role="img"
      aria-label={shared.cardLabel(stylist.name, look.service)}
      aria-hidden={front ? undefined : true}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => end(e, false)}
      onPointerCancel={(e) => end(e, true)}
      style={style}
      className={`absolute inset-0 overflow-hidden rounded-[24px] line bg-wall select-none ${front ? "cursor-grab touch-none will-change-transform active:cursor-grabbing" : "pointer-events-none"}`}
    >
      <LookPhoto
        look={look}
        label={shared.lookPlaceholder(look.id)}
        priority={priority}
      />
      <div className="vibes-shade absolute inset-x-0 bottom-0 h-[46%]" />
      <Stamps
        calm={calm}
        yesText={c.yesStamp}
        noText={c.noStamp}
        top={70}
        yesRef={yes}
        noRef={no}
      />
      <div className="absolute inset-x-[18px] bottom-[112px] flex flex-col items-start gap-2.5 text-paper">
        <span className="font-display text-[28px] leading-[1.05]">
          {look.service}
        </span>
        <span className="text-ink">
          <StylistTag stylist={stylist} />
        </span>
      </div>
    </div>
  );
}
