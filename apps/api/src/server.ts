import { serve } from "@hono/node-server";
import app from "./app";
import { pool } from "./db";
import { env, isGoogleEnabled } from "./env";

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`✔ API ready on http://localhost:${info.port}`);
  console.log(`  Google sign-in: ${isGoogleEnabled ? "enabled" : "disabled (set GOOGLE_CLIENT_ID/SECRET)"}`);
  console.log(`  Uploads: ${env.CLOUDINARY_URL ? "Cloudinary" : "local folder apps/api/uploads"}`);
});

async function shutdown() {
  server.close();
  await pool.end();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
