import { betterAuth } from "better-auth";
import { testUtils } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import type { Auth } from "./auth";

/** Test-only email login (integrations.md "Sign-in"). Off unless `NODE_ENV=test` or `E2E_LOGIN=1`. */
export function testLoginEnabled(env = process.env): boolean {
  return env.NODE_ENV === "test" || env.E2E_LOGIN === "1";
}

/** Session cookies for an existing user, or null if no such user. Never creates users. */
export async function testSessionCookies(auth: Auth, db: Db, email: string) {
  const [u] = await db
    .select({ id: s.user.id })
    .from(s.user)
    .where(eq(s.user.email, email.trim().toLowerCase()));
  if (!u) return null;
  const helper = betterAuth({
    ...auth.options,
    plugins: [...(auth.options.plugins ?? []), testUtils()],
  });
  const ctx = await helper.$context;
  return ctx.test.getCookies({ userId: u.id });
}
