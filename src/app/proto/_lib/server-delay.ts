import { navigation } from "next/cache";
import { cookies } from "next/headers";
import { LATENCY_COOKIE } from "./constants";

/** Waits the panel latency (cookie) so loading.tsx (L1) shows. Call inside a Suspense boundary. */
export async function serverDelay() {
  await navigation(); // not in the App Shell; a prefetch="navigation" link renders it ahead
  const ms = Number((await cookies()).get(LATENCY_COOKIE)?.value ?? 0);
  if (ms > 0) await new Promise((r) => setTimeout(r, Math.min(ms, 15000)));
}
