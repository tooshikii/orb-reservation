import { testLoginEnabled } from "./auth/test-login";

/** Cookie: delay every action and data read by this many ms. */
export const DELAY_COOKIE = "e2e-delay";
/** Cookie: the next call of this action fails once with `DbUnavailableError`. */
export const FAIL_COOKIE = "e2e-fail";

const MAX_DELAY_MS = 20_000;

export type Faults = { delayMs: number; fail: boolean };

/** Test faults for `action`, from cookies. Off unless the E2E login guard is on. */
export function readFaults(
  get: (name: string) => string | undefined,
  env: Record<string, string | undefined>,
  action: string,
): Faults {
  if (!testLoginEnabled(env)) return { delayMs: 0, fail: false };
  const n = Number(get(DELAY_COOKIE));
  const delayMs = Number.isFinite(n) && n > 0 ? Math.min(n, MAX_DELAY_MS) : 0;
  return { delayMs, fail: get(FAIL_COOKIE) === action };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Wait the test delay, if set. For data reads in pages (call inside Suspense). */
export async function testDelay(): Promise<void> {
  if (!testLoginEnabled()) return;
  const { cookies } = await import("next/headers");
  const jar = await cookies();
  const { delayMs } = readFaults((k) => jar.get(k)?.value, process.env, "");
  if (delayMs) await sleep(delayMs);
}

/** In an action: wait the delay; true if this call must fail (cookie is cleared). */
export async function applyFaults(action: string): Promise<boolean> {
  if (!testLoginEnabled()) return false;
  const { cookies } = await import("next/headers");
  const jar = await cookies();
  const f = readFaults((k) => jar.get(k)?.value, process.env, action);
  if (f.delayMs) await sleep(f.delayMs);
  if (f.fail) jar.delete(FAIL_COOKIE);
  return f.fail;
}
