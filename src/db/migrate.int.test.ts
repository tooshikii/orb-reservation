import postgres from "postgres";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runMigrations } from "./migrate";
import { createTempDb } from "./test/temp-db";

const FIXTURES = "src/db/test/fixtures";

let tmp: Awaited<ReturnType<typeof createTempDb>>;
let sql: postgres.Sql;
beforeEach(async () => {
  tmp = await createTempDb();
  sql = postgres(tmp.url, { max: 2, onnotice: () => {} });
});
afterEach(async () => {
  await sql.end();
  await tmp.drop();
});

const tables = async () =>
  (
    await sql<{ name: string }[]>`
      SELECT table_name AS name FROM information_schema.tables
      WHERE table_schema = 'public' ORDER BY 1`
  ).map((r) => r.name);

describe("runMigrations", () => {
  it("rolls back every pending migration when one fails", async () => {
    await expect(
      runMigrations(tmp.url, `${FIXTURES}/rollback`),
    ).rejects.toThrow();
    expect(await tables()).toEqual([]);
    expect(await sql`SELECT * FROM drizzle.__drizzle_migrations`).toHaveLength(
      0,
    );
  });

  it("gives up within about 5 s when another session holds a lock", async () => {
    await sql`CREATE TABLE fx_locked (id integer)`;
    const holder = await sql.reserve();
    await holder`BEGIN`;
    await holder`LOCK TABLE fx_locked IN ACCESS EXCLUSIVE MODE`;
    const started = Date.now();
    try {
      // Drizzle wraps the error; 55P03 = lock_not_available.
      await expect(
        runMigrations(tmp.url, `${FIXTURES}/lock`),
      ).rejects.toMatchObject({ cause: { code: "55P03" } });
      expect(Date.now() - started).toBeLessThan(8000);
    } finally {
      await holder`ROLLBACK`;
      holder.release();
    }
    expect(await sql`SELECT * FROM drizzle.__drizzle_migrations`).toHaveLength(
      0,
    );
  }, 15_000);
});
