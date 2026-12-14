"use client";

import { type ReactNode, useId } from "react";
import { type Settings, useSettings } from "../_lib/settings";

/*
 * ORB loader, three prototype variants. Marks are inlined from
 * docs/handoff/loading-and-optimistic/*.svg so currentColor works.
 * A: 3 globes, spinning meridians (spec). B: 3 globes take turns filling with accent.
 * C: one spinning globe at page size. Timing (300 ms delay, 8 s line) and the
 * reduced-motion swap are CSS in proto.css.
 */

type Variant = Settings["loader"];
const CX = [41, 80, 119] as const;
const SPLINES = "0.12 0 0.39 0;0.61 1 0.88 1";

/** One meridian whose rx goes R → 0 → R over 1.2 s. */
function Meridian({ cx, begin }: { cx: number; begin: number }) {
  return (
    <ellipse cx={cx} cy={30} rx={38.5} ry={28.5}>
      <animate
        attributeName="rx"
        values="38.5;0;38.5"
        dur="1.2s"
        begin={`-${begin.toFixed(3)}s`}
        repeatCount="indefinite"
        keyTimes="0;0.5;1"
        calcMode="spline"
        keySplines={SPLINES}
      />
    </ellipse>
  );
}

/** Chain-link masks: left globe in front on top, right globe in front below. */
function Masks({ id }: { id: string }) {
  const cut = (cx: number, half: "up" | "lo") => (
    <ellipse
      cx={cx}
      cy={30}
      rx={40.9}
      ry={30.9}
      fill="#000"
      clipPath={`url(#${id}-${half})`}
    />
  );
  const mask = (n: number, cuts: ReactNode) => (
    <mask
      id={`${id}-m${n}`}
      maskUnits="userSpaceOnUse"
      x={0}
      y={0}
      width={160}
      height={60}
    >
      <rect width={160} height={60} fill="#fff" />
      {cuts}
    </mask>
  );
  return (
    <defs>
      <clipPath id={`${id}-up`}>
        <rect width={160} height={30} />
      </clipPath>
      <clipPath id={`${id}-lo`}>
        <rect y={30} width={160} height={30} />
      </clipPath>
      {mask(1, cut(80, "lo"))}
      {mask(
        2,
        <>
          {cut(41, "up")}
          {cut(119, "lo")}
        </>,
      )}
      {mask(3, cut(80, "up"))}
    </defs>
  );
}

/** Equator + 2 parallels; they never move. `w` is the mark width (160 or 80). */
const Parallels = ({ w = 160 }: { w?: number }) => {
  const [eq, par] = w === 160 ? [2.5, 7.7] : [1.5, 6.7];
  return (
    <>
      <line x1={eq} y1={30} x2={w - eq} y2={30} />
      <line x1={par} y1={15.75} x2={w - par} y2={15.75} />
      <line x1={par} y1={44.25} x2={w - par} y2={44.25} />
    </>
  );
};

type Mode = "spin" | "fill" | "static";

/** 3-globe mark, viewBox 160×60. */
function Globes({ mode, className }: { mode: Mode; className: string }) {
  const id = `orb${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg
      viewBox="0 0 160 60"
      aria-hidden="true"
      className={className}
      width={128}
      height={48}
    >
      <Masks id={id} />
      <g fill="none" stroke="currentColor" strokeWidth={1.8}>
        {CX.map((cx, i) => (
          <g key={cx} mask={`url(#${id}-m${i + 1})`}>
            {mode === "fill" && (
              <ellipse
                cx={cx}
                cy={30}
                rx={38.5}
                ry={28.5}
                stroke="none"
                className={`orb-fill orb-fill-${i}`}
              />
            )}
            <ellipse cx={cx} cy={30} rx={38.5} ry={28.5} />
            {mode === "spin" ? (
              [0, 0.4, 0.8].map((b) => (
                <Meridian key={b} cx={cx} begin={b + i * 0.1} />
              ))
            ) : (
              <>
                <ellipse cx={cx} cy={30} rx={25} ry={28.5} />
                <ellipse cx={cx} cy={30} rx={12} ry={28.5} />
                <line x1={cx} y1={1.5} x2={cx} y2={58.5} />
              </>
            )}
          </g>
        ))}
        <Parallels />
      </g>
    </svg>
  );
}

/** One globe, viewBox -2 -2 84 64. */
function Globe({
  mode,
  className,
  height,
  stroke,
}: {
  mode: Mode;
  className: string;
  height: number;
  stroke: number;
}) {
  return (
    <svg
      viewBox="-2 -2 84 64"
      aria-hidden="true"
      className={className}
      height={height}
      width={Math.round((height * 84) / 64)}
    >
      <g fill="none" stroke="currentColor" strokeWidth={stroke}>
        {mode === "fill" && (
          <ellipse
            cx={40}
            cy={30}
            rx={38.5}
            ry={28.5}
            stroke="none"
            className="orb-fill orb-fill-solo"
          />
        )}
        <ellipse cx={40} cy={30} rx={38.5} ry={28.5} />
        {mode === "spin" ? (
          [0, 0.4, 0.8].map((b) => <Meridian key={b} cx={40} begin={b} />)
        ) : (
          <>
            <ellipse cx={40} cy={30} rx={30.54} ry={28.5} />
            <ellipse cx={40} cy={30} rx={5.03} ry={28.5} />
            <ellipse cx={40} cy={30} rx={35.57} ry={28.5} />
          </>
        )}
        <Parallels w={80} />
      </g>
    </svg>
  );
}

/** Animated + static mark; CSS shows one (reduced motion = static). */
function Mark({ size, variant }: { size: Size; variant: Variant }) {
  const motion: Mode = variant === "B" ? "fill" : "spin";
  if (size === "inline")
    return (
      <>
        <Globe mode={motion} className="orb-anim" height={20} stroke={4.5} />
        <Globe mode="static" className="orb-static" height={20} stroke={4.5} />
      </>
    );
  if (variant === "C")
    return (
      <>
        <Globe mode="spin" className="orb-anim" height={48} stroke={2} />
        <Globe mode="static" className="orb-static" height={48} stroke={2} />
      </>
    );
  return (
    <>
      <Globes mode={motion} className="orb-anim" />
      <Globes mode="static" className="orb-static" />
    </>
  );
}

type Size = "page" | "inline";

/**
 * Loader with the HANDOFF timing: hidden for 300 ms, fades in over 120 ms,
 * "Still working…" after `slowAfterMs`. Variant comes from the panel unless set.
 */
export function OrbLoader({
  size,
  label = "Loading",
  slowAfterMs = 8000,
  variant,
  hideLabel = false,
}: {
  size: Size;
  label?: string;
  slowAfterMs?: number;
  variant?: Variant;
  /** Inline only: label for screen readers only (e.g. inside a button). */
  hideLabel?: boolean;
}) {
  const fromPanel = useSettings().loader;
  const v = variant ?? fromPanel;
  const slow = (
    <span
      className="orb-slow text-small text-muted"
      style={{ animationDelay: `${slowAfterMs}ms` }}
    >
      Still working… the connection is slow.
    </span>
  );
  if (size === "inline")
    return (
      <output
        aria-live="polite"
        className="orb-loader inline-flex items-center gap-2"
      >
        <Mark size="inline" variant={v} />
        <span className={hideLabel ? "sr-only" : "label"}>{label}</span>
      </output>
    );
  return (
    <output
      aria-live="polite"
      className="orb-loader flex flex-col items-center gap-2 text-center"
    >
      <Mark size="page" variant={v} />
      <span className="label">{label}</span>
      {slow}
    </output>
  );
}
