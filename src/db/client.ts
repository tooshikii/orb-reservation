import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type Env = Record<string, string | undefined>;

export type Db = ReturnType<typeof createDb>["db"];

/**
 * postgres.js options. No prepared statements: Supabase's transaction pooler (Supavisor, 6543)
 * can't hold them. One connection per Vercel function instance; 5 elsewhere.
 * Timeouts (seconds) hand idle connections back to the shared Supavisor pool,
 * so warm instances can't fill it, and make a full pool fail fast.
 */
export function clientOptions(env: Env = process.env) {
  return {
    prepare: false,
    max: env.VERCEL ? 1 : 5,
    idle_timeout: 20,
    connect_timeout: 10,
    max_lifetime: 60 * 5,
    onnotice: () => {},
  } satisfies postgres.Options<Record<string, never>>;
}

/** Opens a pooled connection. Call `close()` in scripts and tests. The app keeps one per instance (`server/deps.ts`). */
export function createDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL is not set");
  const sql = postgres(url, clientOptions());
  return {
    db: drizzle(sql, { schema, casing: "snake_case" }),
    close: () => sql.end(),
  };
}
