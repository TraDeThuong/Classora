import { env } from "../env";

/** Seed and reset wipe data, so they only run against a local database unless forced. */
export function assertLocalDatabase() {
  const host = new URL(env.DATABASE_URL).hostname;
  const isLocal = ["localhost", "127.0.0.1", "::1"].includes(host);

  if (!isLocal && process.env.ALLOW_REMOTE_DB_WIPE !== "1") {
    throw new Error(
      `Refusing to wipe non-local database at "${host}". Set ALLOW_REMOTE_DB_WIPE=1 if you really mean it.`,
    );
  }
}
