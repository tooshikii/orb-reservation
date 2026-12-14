"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, ViewTransition } from "react";
import { useSettings } from "../_lib/settings";
import { OrbLoader } from "./orb-loader";

export type Dir = "nav-forward" | "nav-back";

/** T1 + T3 page wrapper. Put it in each page.tsx (not layouts). Variant from the panel. */
export function PageTransition({ children }: { children: ReactNode }) {
  const { transition } = useSettings();
  const enter =
    transition === "A"
      ? { "nav-forward": "p-fwd", "nav-back": "p-back", default: "content-in" }
      : transition === "B"
        ? {
            "nav-forward": "p-xfade",
            "nav-back": "p-xfade",
            default: "content-in",
          }
        : "none";
  const exit =
    transition === "A"
      ? { "nav-forward": "p-fwd", "nav-back": "p-back", default: "none" }
      : transition === "B"
        ? { "nav-forward": "p-xfade", "nav-back": "p-xfade", default: "none" }
        : "none";
  return (
    <ViewTransition enter={enter} exit={exit} default="none">
      <div className="flex flex-1 flex-col gap-4">{children}</div>
    </ViewTransition>
  );
}

/** T2 shared card. With morph off it renders the child as is. */
export function Morph({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  const { morph, transition } = useSettings();
  if (!morph || transition === "C") return children;
  return (
    <ViewTransition name={name} share="morph" default="none">
      {children}
    </ViewTransition>
  );
}

/** L1 loader for loading.tsx, with the T3 fade-out. */
export function RouteLoader() {
  const { transition } = useSettings();
  return (
    <ViewTransition
      exit={transition === "C" ? "none" : "loader-out"}
      default="none"
    >
      <div className="flex flex-1 items-center justify-center py-24">
        <OrbLoader size="page" />
      </div>
    </ViewTransition>
  );
}

/**
 * Lets real UI components (which render plain `<Link>`s) navigate with a transition type.
 * Catches clicks on /proto links inside and pushes them with `dir`.
 * Also prefetches those links fully (kind "navigation"), on mount and after each click
 * (e.g. the C2 "Next" link that appears when a slot is chosen), so T2 can morph.
 */
export function NavIntercept({
  dir = "nav-forward",
  children,
  className,
}: {
  dir?: Dir;
  children: ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(new Set<string>());
  const prefetchAll = () => {
    for (const a of box.current?.querySelectorAll<HTMLAnchorElement>(
      'a[href^="/proto"]',
    ) ?? []) {
      const href = a.getAttribute("href") ?? "";
      if (done.current.has(href)) continue;
      done.current.add(href);
      router.prefetch(href, { kind: "navigation" });
    }
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: once on mount; clicks re-run it
  useEffect(prefetchAll, []);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: delegates clicks of the links inside
    // biome-ignore lint/a11y/useKeyWithClickEvents: links inside keep their own keyboard handling
    <div
      ref={box}
      className={className}
      onClick={() => requestAnimationFrame(prefetchAll)}
      onClickCapture={(e) => {
        const a = (e.target as Element).closest("a");
        if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const url = new URL(a.href);
        if (url.origin !== location.origin) return;
        e.preventDefault();
        e.stopPropagation();
        // Real-app links (privacy, manage link) would leave the prototype.
        if (!url.pathname.startsWith("/proto")) return;
        router.push(url.pathname + url.search, { transitionTypes: [dir] });
      }}
    >
      {children}
    </div>
  );
}
