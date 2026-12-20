/** Throwaway databases on the test server, for tests that need an empty DB. */
import { randomBytes } from "node:crypto";
import postgres from "postgres";

const BASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test";

/** Creates an empty database and returns its URL and a drop function. */
export async function createTempDb() {
  const name = `orb_tmp_${randomBytes(4).toString("hex")}`;
  const admin = postgres(BASE_URL, { max: 1, onnotice: () => {} });
  await admin.unsafe(`CREATE DATABASE ${name}`);
  const url = new URL(BASE_URL);
  url.pathname = `/${name}`;
  return {
    url: url.toString(),
    drop: async () => {
      await admin.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await admin.end();
    },
  };
}
