/** Seed options and CLI guards. Pure: no DB, no env reads unless passed in. */
import { z } from "zod";

/** Default seeded logins. Tests, e2e and the dev-login buttons rely on these. */
export const SEED_EMAILS = {
  admin: "admin@orb.test",
  stylist: "sei@orb.test",
} as const;

type Env = Record<string, string | undefined>;

export const seedModeSchema = z.enum(["demo", "staging"]);
export type SeedMode = z.infer<typeof seedModeSchema>;

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

/** Trims, lowercases and checks both emails. Throws if invalid or equal. */
export function seedEmails(over: {
  adminEmail?: string;
  stylistEmail?: string;
}) {
  const admin = emailSchema.parse(over.adminEmail ?? SEED_EMAILS.admin);
  const stylist = emailSchema.parse(over.stylistEmail ?? SEED_EMAILS.stylist);
  if (admin === stylist)
    throw new Error("Admin and stylist seed emails must differ");
  return { admin, stylist };
}

/** Seed options from env. Only the CLI calls this; empty values mean "use the default". */
export function seedOptionsFromEnv(env: Env) {
  const blank = (v?: string) => (v?.trim() ? v : undefined);
  return {
    mode: seedModeSchema.parse(blank(env.SEED_MODE) ?? "demo"),
    adminEmail: blank(env.SEED_ADMIN_EMAIL),
    stylistEmail: blank(env.SEED_STYLIST_EMAIL),
  };
}

/** Hosts the seed may wipe without `SEED_ALLOW_REMOTE=1`. `postgres` is the docker-compose service. */
export const LOCAL_DB_HOSTS = ["localhost", "127.0.0.1", "[::1]", "postgres"];

/** Host of a database URL, without user or password. */
export function dbHost(url: string): string {
  return new URL(url).hostname;
}

/** Null if seeding may go ahead, else the reason to stop. */
export function remoteSeedRefusal(url: string, env: Env): string | null {
  const host = dbHost(url);
  if (LOCAL_DB_HOSTS.includes(host) || env.SEED_ALLOW_REMOTE === "1")
    return null;
  return `Refusing to seed remote database host "${host}": the seed wipes all app tables. Set SEED_ALLOW_REMOTE=1 to go ahead.`;
}
