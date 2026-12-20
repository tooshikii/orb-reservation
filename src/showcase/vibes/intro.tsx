"use client";

import {
  Fragment,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { PrimaryButton } from "@/components/ui/button";
import type { ShowcaseLook } from "./content";
import type { Copy, Tone } from "./copy";
import { shared } from "./copy";
import { LookPhoto, Placeholder, Stamps } from "./look-parts";

/** Demo timings (HANDOFF-round2.md §1). */
export const DEMO = {
  firstMs: 1300,
  everyMs: 3000,
  dragMs: 700,
  dragPx: 110,
  dragDeg: 7,
  flyAtMs: 900,
  flyMs: 280,
  flyPx: 520,
  flyDeg: 20,
  nextAtMs: 1250,
} as const;
const EASE_REST = "cubic-bezier(.2,.8,.2,1)";
const EASE_DRAG = "cubic-bezier(.3,.6,.3,1)";
const STACK = 3;

const depthTransform = (d: number, calm: boolean) => {
  if (d === 1)
    return calm
      ? "scale(.95) translateY(-12px)"
      : "rotate(-4deg) scale(.94) translateY(-10px)";
  if (d === 2)
    return calm
      ? "scale(.9) translateY(-24px)"
      : "rotate(5deg) scale(.88) translateY(-20px)";
  return "none";
};

/** V1: stack fills the stage and swipes itself; text sits over it; Start pinned below. */
export function Intro({
  looks,
  tone,
  c,
  reduced,
  onGo,
}: {
  looks: readonly ShowcaseLook[];
  tone: Tone;
  c: Copy;
  reduced: boolean;
  onGo: () => void;
}) {
  const n = looks.length;
  const size = Math.min(STACK, n);
  const [head, setHead] = useState(0);
  const stack = Array.from({ length: size }, (_, d) => looks[(head + d) % n]);
  const photos = looks.slice(0, size).every((l) => l.src) && size > 0;
  const calm = tone === "calm";

  const front = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const stop = useSwipeDemo({
    enabled: photos && !reduced && n > 1,
    front,
    hand,
    calm,
    onNext: () => setHead((h) => (h + 1) % n),
  });

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-3.5">
      <div className="relative -mx-1 min-h-[320px] flex-1" onPointerDown={stop}>
        <div className="absolute inset-[6px_0_0_0]">
          {photos ? (
            stack.map((l, d) => (
              <StackCard
                key={l.id}
                look={l}
                depth={d}
                calm={calm}
                c={c}
                enter={head > 0 && d === size - 1}
                cardRef={d === 0 ? front : undefined}
              />
            ))
          ) : (
            <div className="absolute inset-0 overflow-hidden rounded-card line">
              <Placeholder label={shared.introPlaceholder} />
            </div>
          )}
        </div>
        {photos && !reduced && (
          <div
            ref={hand}
            aria-hidden
            data-demo-hand
            className="pointer-events-none absolute top-[42%] left-1/2 z-[6] -ml-[22px] size-[44px] rounded-full border-2 border-ink bg-paper/70 opacity-0"
          />
        )}
        <div className="vibes-fade pointer-events-none absolute -inset-x-px -bottom-px z-[5] flex flex-col gap-2.5 rounded-b-card px-[22px] pt-[90px] pb-[22px]">
          <h1 className="m-0 font-display text-[30px] leading-[1.05]">
            <Words key={tone} text={c.introTitle} start={250} />
          </h1>
          <p className="m-0">
            <Words key={tone} text={c.introBody} start={500} />
          </p>
          <p className="m-0 text-muted text-small">{c.introHint(n)}</p>
        </div>
      </div>
      <PrimaryButton
        type="button"
        onClick={() => {
          stop();
          onGo();
        }}
      >
        {c.introButton}
      </PrimaryButton>
    </section>
  );
}

/** Each word rises in, 70 ms apart. Spaces stay real text so the accessible name reads normally. */
function Words({ text, start }: { text: string; start: number }) {
  return text.split(" ").map((w, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: words of a fixed string
    <Fragment key={i}>
      {i > 0 && " "}
      <span
        className="vibes-word"
        style={{ animationDelay: `${start + i * 70}ms` }}
      >
        {w}
      </span>
    </Fragment>
  ));
}

/** One card of the intro stack. Depth 0 = front. Depth changes ease in 520 ms. */
function StackCard({
  look,
  depth,
  calm,
  c,
  enter,
  cardRef,
}: {
  look: ShowcaseLook;
  depth: number;
  calm: boolean;
  c: Copy;
  enter: boolean;
  cardRef?: RefObject<HTMLDivElement | null>;
}) {
  const el = useRef<HTMLDivElement>(null);
  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      el.current = node;
      if (cardRef) cardRef.current = node;
    },
    [cardRef],
  );
  // The card new at the back fades in rather than popping.
  // biome-ignore lint/correctness/useExhaustiveDependencies: mount only
  useLayoutEffect(() => {
    if (!enter) return;
    const a = el.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], {
      duration: 300,
    });
    return () => a?.cancel();
  }, []);
  return (
    <div
      ref={ref}
      aria-hidden={depth > 0 || undefined}
      data-depth={depth}
      style={{
        zIndex: 3 - depth,
        transform: depthTransform(depth, calm),
        transition: `transform 520ms ${EASE_REST}`,
      }}
      className="absolute inset-0 origin-[50%_90%] overflow-hidden rounded-card line bg-wall"
    >
      <LookPhoto look={look} priority={depth === 0} />
      <Stamps calm={calm} yesText={c.yesStamp} noText={c.noStamp} />
    </div>
  );
}

/**
 * Auto swipe loop: first step after 1.3 s, then every 3 s, alternating right/left.
 * Returns `stop`, which ends it for good. Every timer and animation is cleared on stop and unmount.
 */
function useSwipeDemo({
  enabled,
  front,
  hand,
  calm,
  onNext,
}: {
  enabled: boolean;
  front: RefObject<HTMLDivElement | null>;
  hand: RefObject<HTMLDivElement | null>;
  calm: boolean;
  onNext: () => void;
}) {
  const timeouts = useRef(new Set<ReturnType<typeof setTimeout>>());
  const interval = useRef<ReturnType<typeof setInterval>>(undefined);
  const anims = useRef<Animation[]>([]);
  const live = useRef({ calm, onNext });
  live.current = { calm, onNext };

  const stop = useCallback(() => {
    for (const t of timeouts.current) clearTimeout(t);
    timeouts.current.clear();
    clearInterval(interval.current);
    interval.current = undefined;
    for (const a of anims.current) a.cancel();
    anims.current = [];
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let dir = 1;
    const later = (fn: () => void, ms: number) => {
      const t = setTimeout(() => {
        timeouts.current.delete(t);
        fn();
      }, ms);
      timeouts.current.add(t);
    };
    const run = (
      el: Element | null | undefined,
      frames: Keyframe[],
      opts: KeyframeAnimationOptions,
    ) => {
      const a = el?.animate?.(frames, { fill: "forwards", ...opts });
      if (a) anims.current.push(a);
    };

    const step = () => {
      const card = front.current;
      const dot = hand.current;
      if (!card) return;
      for (const a of anims.current) a.cancel();
      anims.current = [];
      const d = dir;
      dir = -dir;
      const { calm } = live.current;
      const x = d * DEMO.dragPx;
      const drag = `translateX(${x}px) rotate(${calm ? 0 : d * DEMO.dragDeg}deg)`;
      const fly = `translateX(${d * DEMO.flyPx}px) rotate(${calm ? 0 : d * DEMO.flyDeg}deg)`;

      // 1. Finger lands at the centre; card and finger drag a little; stamp fades in.
      const dragOpts = { duration: DEMO.dragMs, easing: EASE_DRAG };
      run(
        dot,
        [
          { opacity: 1, transform: "translateX(0)" },
          { opacity: 1, transform: `translateX(${x}px)` },
        ],
        dragOpts,
      );
      run(card, [{ transform: "none" }, { transform: drag }], dragOpts);
      run(
        card.querySelector(`[data-stamp="${d > 0 ? "yes" : "no"}"]`),
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: 500, delay: 200 },
      );

      // 2. Finger lifts; card flies out (calm fades).
      later(() => {
        run(
          dot,
          [
            { opacity: 1, transform: `translateX(${x}px)` },
            { opacity: 0, transform: `translateX(${x}px)` },
          ],
          { duration: 300 },
        );
        run(
          card,
          [
            { transform: drag, opacity: 1 },
            { transform: fly, opacity: calm ? 0 : 1 },
          ],
          { duration: DEMO.flyMs, easing: "ease-in" },
        );
      }, DEMO.flyAtMs);

      // 3. Used card leaves; the rest step forward.
      later(() => live.current.onNext(), DEMO.nextAtMs);
    };

    later(() => {
      step();
      interval.current = setInterval(step, DEMO.everyMs);
    }, DEMO.firstMs);
    return stop;
  }, [enabled, front, hand, stop]);

  return stop;
}
