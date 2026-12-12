import { headers } from "next/headers";
import { db } from "@/server/deps";
import { type Auth, createAuth } from "./auth";

const g = globalThis as { __orbAuth?: Auth };

/** Shared Better Auth instance (one per server process). */
export function getAuth(): Auth {
  g.__orbAuth ??= createAuth(db());
  return g.__orbAuth;
}

/** Current session from request cookies, or null. */
export async function getSession() {
  // Read the request first: it marks the page dynamic before any DB access.
  const h = await headers();
  return getAuth().api.getSession({ headers: h });
}
