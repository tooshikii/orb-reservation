import { SEED_EMAILS } from "@/db/seed-options";
import { t } from "@/messages/en";
import { testLoginEnabled } from "./test-login";

type Env = Record<string, string | undefined>;

/** Google sign-in needs both keys. Previews and local fake runs have none. */
export function googleConfigured(env: Env = process.env): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

export type DevLogin = { label: string; email: string; next: string };

/** What `/sign-in` offers: Google if configured, seeded dev logins if test login is on. */
export function signInOptions(env: Env = process.env) {
  const devLogins: DevLogin[] = testLoginEnabled(env)
    ? [
        { label: t.auth.devAdmin, email: SEED_EMAILS.admin, next: "/admin" },
        { label: t.auth.devSei, email: SEED_EMAILS.stylist, next: "/me" },
      ]
    : [];
  return { google: googleConfigured(env), devLogins };
}
