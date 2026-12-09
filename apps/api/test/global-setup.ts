import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { fileURLToPath } from "node:url";

/** Rebuild the test database from the migrations once per run. */
export default async function setup() {
  const url =
    process.env.TEST_DATABASE_URL ?? "postgres://classora:classora@localhost:5432/classora_test";
  const pool = new pg.Pool({ connectionString: url });

  try {
    await pool.query(
      "DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;",
    );
  } catch (error) {
    await pool.end();
    throw new Error(
      `Could not reach the test database (${url}). Is Postgres running? Try: npm run db:up\n${String(error)}`,
    );
  }

  await migrate(drizzle(pool), {
    migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)),
  });
  await pool.end();
}
