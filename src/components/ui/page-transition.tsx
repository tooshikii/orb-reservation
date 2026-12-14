import { type ReactNode, Suspense, ViewTransition } from "react";

/** Navigation types. Links say which way they go; untyped updates never animate. */
export const FORWARD = ["nav-forward"];
export const BACK = ["nav-back"];

const DIRECTION = {
  "nav-forward": "nav-forward",
  "nav-back": "nav-back",
  default: "none",
};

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
 * Suspense with T3: the loader fades out, the content fades in and rises. Only when the
 * loader actually showed (a reveal has no navigation type).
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
        <ViewTransition exit="loader-out" default="none">
          {fallback}
        </ViewTransition>
      }
    >
      <ViewTransition
        enter={{
          default: "content-in",
          "nav-forward": "none",
          "nav-back": "none",
        }}
        default="none"
      >
        {children}
      </ViewTransition>
    </Suspense>
  );
}
