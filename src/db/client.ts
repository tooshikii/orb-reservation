import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = ReturnType<typeof createDb>["db"];

/** Opens a pooled connection. Call `close()` in scripts and tests. */
export function createDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL is not set");
  const sql = postgres(url, { max: 5, onnotice: () => {} });
  return {
    db: drizzle(sql, { schema, casing: "snake_case" }),
    close: () => sql.end(),
  };
}
