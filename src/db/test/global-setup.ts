/** Resets the test database and applies migrations once per integration run. */
import postgres from "postgres";
import { runMigrations } from "../migrate";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test";

export default async function setup() {
  const sql = postgres(TEST_DATABASE_URL, { onnotice: () => {} });
  await sql`DROP SCHEMA IF EXISTS drizzle CASCADE`;
  await sql`DROP SCHEMA public CASCADE`;
  await sql`CREATE SCHEMA public`;
  await sql.end();
  await runMigrations(TEST_DATABASE_URL);
  process.env.DATABASE_URL = TEST_DATABASE_URL;
}
