"use client";

import { type ReactNode, useSyncExternalStore, ViewTransition } from "react";
import { cardMorphOn } from "@/lib/in-app-browser";

const noop = () => () => {};

/** Booking card name for T2. One per service, so C1's rows don't clash. */
export const morphName = (serviceId: string) => `booking-summary-${serviceId}`;

/**
 * T2: the booking card travels between C1 row, C2/C3 summary card and C4 ticket.
 * Pairs only when both ends are on screen in the first frame; else the page just does T1.
 */
export function MorphCard({
  serviceId,
  children,
}: {
  serviceId: string;
  children: ReactNode;
}) {
  const on = useSyncExternalStore(
    noop,
    () => cardMorphOn(navigator.userAgent),
    () => true,
  );
  if (!on) return children;
  return (
    <ViewTransition name={morphName(serviceId)} share="morph" default="none">
      {children}
    </ViewTransition>
  );
}
