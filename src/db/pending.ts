/**
 * Lists migrations not yet applied. Usage: pnpm db:pending
 * In Actions, writes `count=<n>` and `tags=<a,b>` to $GITHUB_OUTPUT.
 * Exit 0 either way; exit 1 only when the database can't be read.
 */
import "./load-env";
import { appendFileSync, readFileSync } from "node:fs";
import postgres from "postgres";

type Journal = { entries: { tag: string; when: number }[] };

/** Same rule as drizzle's migrator: entries newer than the last applied one. */
export function pendingTags(journal: Journal, lastApplied: number | null) {
  return journal.entries
    .filter((e) => lastApplied === null || e.when > lastApplied)
    .map((e) => e.tag);
}

export function readJournal(folder: string): Journal {
  return JSON.parse(readFileSync(`${folder}/meta/_journal.json`, "utf8"));
}

/** Postgres codes for a missing schema or table: nothing applied yet. */
const NOT_MIGRATED = new Set(["3F000", "42P01"]);

async function lastApplied(url: string) {
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    const [row] = await sql<{ last: string | null }[]>`
      SELECT max(created_at)::text AS last FROM drizzle.__drizzle_migrations`;
    return row.last === null ? null : Number(row.last);
  } catch (err) {
    if (NOT_MIGRATED.has((err as { code?: string }).code ?? "")) return null;
    throw err;
  } finally {
    await sql.end();
  }
}

export async function readPending(url: string, folder = "drizzle") {
  return pendingTags(readJournal(folder), await lastApplied(url));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  readPending(url).then(
    (tags) => {
      console.log(
        tags.length ? `pending: ${tags.join(", ")}` : "no pending migrations",
      );
      const out = process.env.GITHUB_OUTPUT;
      if (out)
        appendFileSync(out, `count=${tags.length}\ntags=${tags.join(",")}\n`);
    },
    (err) => {
      // Message only: a postgres error never holds the URL, but keep output short.
      console.error(`cannot read migrations: ${(err as Error).message}`);
      process.exit(1);
    },
  );
}
