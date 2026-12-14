import { type ReactNode, Suspense, ViewTransition } from "react";

/** Navigation types. Links say which way they go; untyped updates never animate. */
export const FORWARD = ["nav-forward"];
export const BACK = ["nav-back"];

const DIRECTION = {
  "nav-forward": "nav-forward",
  "nav-back": "nav-back",
  default: "none",
};
/** T3 reveal, unless this is a navigation (then T1). */
const REVEAL = { ...DIRECTION, default: "content-in" };

/**
 * T1: directional slide on in-app navigation. Goes in each page (via `Page`), never in a
 * layout: layouts persist, so enter/exit never fire there.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={DIRECTION} exit={DIRECTION} default="none">
      {children}
    </ViewTransition>
  );
}

/**
 * Suspense with T3: loader fades out, content fades in and rises. On navigation it
 * slides (T1) instead: only the outermost ViewTransition animates, so it must carry T1.
 */
export function PageSuspense({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <ViewTransition enter={DIRECTION} exit="loader-out" default="none">
          {fallback}
        </ViewTransition>
      }
    >
      <ViewTransition enter={REVEAL} exit={DIRECTION} default="none">
        {children}
      </ViewTransition>
    </Suspense>
  );
}
