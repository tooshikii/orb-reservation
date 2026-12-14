"use client";

import { settings } from "./settings";

export class FakeSaveError extends Error {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * A fake server call: waits the panel latency, then runs `fn`.
 * Saves fail once when "Force next save to fail" is on (the switch turns itself off), so Try again succeeds.
 */
export async function fakeCall<T>(
  fn: () => T,
  { save = true }: { save?: boolean } = {},
): Promise<T> {
  const s = settings.get();
  await sleep(s.latency);
  if (save && settings.get().fail) {
    settings.set({ fail: false });
    throw new FakeSaveError("forced");
  }
  return fn();
}
