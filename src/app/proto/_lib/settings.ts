"use client";

import { useSyncExternalStore } from "react";

/** Prototype control panel choices. Kept in localStorage; latency is also a cookie so server pages can wait. */
export type Settings = {
  latency: number;
  fail: boolean;
  reducedMotion: "system" | "on";
  loader: "A" | "B" | "C" | "D" | "E" | "F" | "G";
  transition: "A" | "B" | "C";
  morph: boolean;
};

export const LATENCIES = [0, 200, 800, 3000, 10000] as const;

import { LATENCY_COOKIE } from "./constants";

const KEY = "orb-proto-settings";
const DEFAULTS: Settings = {
  latency: 800,
  fail: false,
  reducedMotion: "system",
  loader: "A",
  transition: "A",
  morph: true,
};

let current = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();

function apply(s: Settings) {
  // biome-ignore lint/suspicious/noDocumentCookie: one plain cookie; Cookie Store API is missing in older Safari
  document.cookie = `${LATENCY_COOKIE}=${s.latency}; path=/; SameSite=Lax`;
  if (s.reducedMotion === "on") document.documentElement.dataset.protoRm = "1";
  else delete document.documentElement.dataset.protoRm;
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) current = { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    // Bad JSON: keep defaults.
  }
  apply(current);
}

export const settings = {
  get(): Settings {
    load();
    return current;
  },
  set(patch: Partial<Settings>) {
    load();
    current = { ...current, ...patch };
    localStorage.setItem(KEY, JSON.stringify(current));
    apply(current);
    for (const l of listeners) l();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

/** Current choices. Defaults on the server and during hydration. */
export function useSettings(): Settings {
  return useSyncExternalStore(settings.subscribe, settings.get, () => DEFAULTS);
}
