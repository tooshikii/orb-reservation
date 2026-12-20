/**
 * Applies pending migrations in one transaction. Usage: pnpm db:migrate
 * One connection, so the timeouts hold for the whole run. A lock wait over 5 s fails and rolls back.
 */
import "./load-env";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { clientOptions } from "./client";

export async function runMigrations(
  url = process.env.DATABASE_URL,
  migrationsFolder = "drizzle",
) {
  if (!url) throw new Error("DATABASE_URL is not set");
  // Keep the one session alive: the SETs live on it.
  const sql = postgres(url, {
    ...clientOptions(),
    max: 1,
    idle_timeout: 0,
    max_lifetime: null,
  });
  try {
    await sql`SET lock_timeout = '5s'`;
    await sql`SET statement_timeout = '60s'`;
    await migrate(drizzle(sql), { migrationsFolder });
  } finally {
    await sql.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runMigrations().then(
    () => console.log("migrations applied"),
    (err) => {
      console.error(err);
      process.exit(1);
    },
  );
}
