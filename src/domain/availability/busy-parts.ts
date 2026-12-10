import type { Interval, ServiceTiming } from "./types";

const MIN = 60_000;
const plus = (d: Date, min: number) => new Date(d.getTime() + min * MIN);

/** Times the stylist is busy for a service starting at `start`. A processing gap splits it in two. */
export function busyParts(start: Date, service: ServiceTiming): Interval[] {
  const end = plus(start, service.durationMin);
  const { gapStartMin: gapStart, gapLengthMin: gapLength } = service;
  if (!gapStart || !gapLength) return [{ start, end }];
  return [
    { start, end: plus(start, gapStart) },
    { start: plus(start, gapStart + gapLength), end },
  ];
}
