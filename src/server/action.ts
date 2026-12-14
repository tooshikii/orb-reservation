import { unstable_rethrow } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { DbUnavailableError, toFailure } from "./errors";
import { log } from "./log";
import { applyFaults } from "./test-faults";

/**
 * Run a server action body. Expected errors come back as `{ ok: false }`;
 * redirects and bugs are rethrown. `name` keys the E2E fault cookies.
 */
export async function runAction<T>(
  name: string,
  fn: () => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    if (await applyFaults(name)) throw new DbUnavailableError();
    return { ok: true, data: await fn() };
  } catch (err) {
    unstable_rethrow(err);
    const failed = toFailure(err);
    if (!failed) throw err;
    return failed;
  }
}

/** `runAction` behind an optimistic screen (O1–O5): logs each rollback. Never retried (A6). */
export async function runOptimistic<T>(
  name: string,
  who: { stylistId: string } | { userId: string },
  fn: () => Promise<T>,
): Promise<ActionResult<T>> {
  const r = await runAction(name, fn);
  if (!r.ok) log.warn("optimistic_rollback", { code: r.code, ...who });
  return r;
}
