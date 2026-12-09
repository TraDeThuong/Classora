import { pool } from "./index";
import { assertLocalDatabase } from "./guard";

assertLocalDatabase();
await pool.query("DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;");
console.log("✔ Database wiped");
await pool.end();
