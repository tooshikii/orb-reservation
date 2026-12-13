/**
 * `pnpm db:seed`. Reads SEED_MODE, SEED_ADMIN_EMAIL, SEED_STYLIST_EMAIL.
 * Refuses non-local hosts unless SEED_ALLOW_REMOTE=1.
 */
import "./load-env";
import { createDb } from "./client";
import { seed } from "./seed";
import { dbHost, remoteSeedRefusal, seedOptionsFromEnv } from "./seed-options";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const refusal = remoteSeedRefusal(url, process.env);
  if (refusal) {
    console.error(refusal);
    process.exitCode = 1;
    return;
  }
  const options = seedOptionsFromEnv(process.env);
  console.log(`Seeding host ${dbHost(url)} (mode: ${options.mode})`);
  const { db, close } = createDb(url);
  try {
    await seed(db, options);
    console.log("seeded");
  } finally {
    await close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
