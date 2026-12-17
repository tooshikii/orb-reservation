import type { Block, ServiceTiming } from "./types";

const MIN = 60_000;

/** A long service's opening and open part are each at least this long. */
export const OPENING_EDGE_MIN = 15;

/** True if `opening` leaves at least 15 min blocked and 15 min open. */
export const openingFits = (opening: number, durationMin: number) =>
  opening >= OPENING_EDGE_MIN && opening <= durationMin - OPENING_EDGE_MIN;
const plus = (d: Date, min: number) => new Date(d.getTime() + min * MIN);

/** Blocks for a service starting at `start`: one hard block, or hard opening + soft rest (long service). */
export function busyParts(start: Date, service: ServiceTiming): Block[] {
  const end = plus(start, service.durationMin);
  const opening = service.longService ? service.openingMin : null;
  if (!opening || opening >= service.durationMin)
    return [{ start, end, kind: "hard" }];
  const split = plus(start, opening);
  return [
    { start, end: split, kind: "hard" },
    { start: split, end, kind: "soft" },
  ];
}

/** Blocks for an event of `[start, end)`: the opening from `start` is hard, the rest soft. */
export function splitEvent(
  start: Date,
  end: Date,
  service: Pick<ServiceTiming, "longService" | "openingMin">,
): Block[] {
  const minutes = (end.getTime() - start.getTime()) / MIN;
  return busyParts(start, { ...service, durationMin: minutes });
}

/** End of the last block. */
export const endOf = (parts: Block[]) => parts[parts.length - 1].end;
