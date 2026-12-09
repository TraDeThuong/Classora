import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Tests share one database, so run files one after another.
    fileParallelism: false,
    globalSetup: ["./test/global-setup.ts"],
    testTimeout: 20000,
    hookTimeout: 30000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        "postgres://classora:classora@localhost:5432/classora_test",
      BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-123456",
      BETTER_AUTH_URL: "http://localhost:5173",
      UPLOAD_DIR: path.join(tmpdir(), "classora-test-uploads"),
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
      CLOUDINARY_URL: "",
    },
  },
});
