import { createDb } from "../src/db/client";
import { runMigrations } from "../src/db/migrate";
import { seed } from "../src/db/seed";

/** Resets and seeds the local DB (`DATABASE_URL`) before the browser run. */
export default async function setup() {
  await runMigrations();
  const { db, close } = createDb();
  try {
    await seed(db);
  } finally {
    await close();
  }
}
