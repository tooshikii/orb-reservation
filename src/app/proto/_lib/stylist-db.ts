"use client";

import { useEffect, useSyncExternalStore } from "react";
import { dayFromToday, SERVICES } from "./fake-data";
import { fakeCall } from "./fake-server";

/*
 * Fake "server" for the stylist screens: in memory, per tab, survives client navigation.
 * Every write goes through fakeCall (latency + forced failure).
 */

export type TimeOff = { id: string; from: string; to: string };
export type Clash = { when: string; who: string };
export type Hours = {
  weekday: number;
  off: boolean;
  start: string;
  end: string;
};

const BOOKINGS = [
  { date: dayFromToday(3), time: "12:00", who: "Lena" },
  { date: dayFromToday(4), time: "15:30", who: "@kai" },
  { date: dayFromToday(9), time: "18:30", who: "@mo.hair" },
];

const weekdayOf = (date: string) =>
  ((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1; // Mon=1..Sun=7

const db = {
  services: SERVICES.map((s) => ({ ...s })),
  timeOff: [{ id: "t1", from: dayFromToday(20), to: dayFromToday(20) }],
  hours: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
    weekday,
    off: weekday === 1 || weekday === 7,
    start: weekday === 4 ? "12:00" : "11:00",
    end: weekday === 6 ? "18:00" : "20:00",
  })) as Hours[],
};

let nextId = 2;

export const read = {
  services: () => db.services.map((s) => ({ ...s })),
  timeOff: () => db.timeOff.map((x) => ({ ...x })),
  hours: () => db.hours.map((h) => ({ ...h })),
};

/** Per-item queue: changes to one item run in order (last value wins); items run in parallel. */
const queues = new Map<string, Promise<unknown>>();
function queued<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const run = (queues.get(key) ?? Promise.resolve()).then(fn, fn);
  queues.set(
    key,
    run.catch(() => {}),
  );
  return track(run);
}

export const api = {
  setHidden: (id: string, hidden: boolean) =>
    queued(`service:${id}`, () =>
      fakeCall(() => {
        const s = db.services.find((x) => x.id === id);
        if (s) s.hidden = hidden;
        return read.services();
      }),
    ),
  addTimeOff: (from: string, to: string) =>
    queued("time-off:new", () =>
      fakeCall(() => {
        const row = { id: `t${nextId++}`, from, to };
        db.timeOff.unshift(row);
        const clashes: Clash[] = BOOKINGS.filter(
          (b) => b.date >= from && b.date <= to,
        ).map((b) => ({ when: `${b.date} ${b.time}`, who: b.who }));
        return { row, clashes };
      }),
    ),
  removeTimeOff: (id: string) =>
    queued(`time-off:${id}`, () =>
      fakeCall(() => {
        db.timeOff = db.timeOff.filter((x) => x.id !== id);
        return null;
      }),
    ),
  saveHours: (hours: Hours[]) =>
    queued("hours", () =>
      fakeCall(() => {
        db.hours = hours.map((h) => ({ ...h }));
        const outside: Clash[] = BOOKINGS.filter((b) => {
          const h = hours.find((x) => x.weekday === weekdayOf(b.date));
          return !h || h.off || b.time < h.start || b.time >= h.end;
        }).map((b) => ({ when: `${b.date} ${b.time}`, who: b.who }));
        return { hours: read.hours(), outside };
      }),
    ),
};

/* ---------- Pending writes (beforeunload) ---------- */

let pending = 0;
const pendingListeners = new Set<() => void>();
function setPending(n: number) {
  pending = n;
  for (const l of pendingListeners) l();
}
function track<T>(p: Promise<T>): Promise<T> {
  setPending(pending + 1);
  return p.finally(() => setPending(pending - 1));
}

/** Warns before closing the tab while an optimistic write is pending (stylist screens only). */
export function useBeforeUnloadWhilePending() {
  const n = useSyncExternalStore(
    (l) => {
      pendingListeners.add(l);
      return () => pendingListeners.delete(l);
    },
    () => pending,
    () => 0,
  );
  useEffect(() => {
    if (n === 0) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [n]);
}

/* ---------- Rollback toast: one at a time, newest wins ---------- */

export type ToastState = { message: string; retry: () => void } | null;
let toast: ToastState = null;
const toastListeners = new Set<() => void>();

export const toasts = {
  show(t: ToastState) {
    toast = t;
    for (const l of toastListeners) l();
  },
  clear() {
    if (toast) toasts.show(null);
  },
};

export function useToast(): ToastState {
  return useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => toastListeners.delete(l);
    },
    () => toast,
    () => null,
  );
}

/** Rollback bookkeeping: HANDOFF section 3 step 6 (console stands in for log.warn). */
export function rollback(message: string, retry: () => void) {
  console.warn("optimistic_rollback", { code: "forced", stylistId: "sei" });
  toasts.show({ message, retry });
}
