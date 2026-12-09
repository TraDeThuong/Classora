import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import { auth } from "./auth";
import { env } from "./env";
import { HttpError } from "./lib/http";
import { MAX_IMAGE_BYTES } from "./lib/storage";
import { serveLocalUpload } from "./lib/uploads";
import { findStudentByUserId, findTeacherByUserId, requireStudent, sessionMiddleware } from "./middleware/auth";
import { accountRoutes } from "./routes/account";
import { studentRoutes } from "./routes/student";
import { teacherRoutes } from "./routes/teacher";
import type { AppEnv } from "./types";

const app = new Hono<AppEnv>();

if (env.NODE_ENV === "development") app.use("*", logger());
app.use("*", secureHeaders());
app.use(
  "/api/*",
  bodyLimit({
    maxSize: MAX_IMAGE_BYTES + 256 * 1024,
    onError: (c) => c.json({ error: "Request is too large" }, 413),
  }),
);

app.get("/api/health", (c) => c.json({ ok: true }));
app.get("/api/uploads/*", serveLocalUpload);

// Better Auth owns everything under /api/auth (sign-up, sign-in, Google, session…).
app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

app.use("/api/*", sessionMiddleware);

app.route("/api/account", accountRoutes);

// "Who am I" for each portal: null instead of an error when not that role.
app.get("/api/teacher/me", async (c) => {
  const user = c.get("user");
  return c.json(user ? await findTeacherByUserId(user.id) : null);
});
app.get("/api/student/me", async (c) => {
  const user = c.get("user");
  return c.json(user ? await findStudentByUserId(user.id) : null);
});

app.route("/api/teacher", teacherRoutes);
app.use("/api/student/*", requireStudent);
app.route("/api/student", studentRoutes);

app.notFound((c) => c.json({ error: "Not found" }, 404));

app.onError((error, c) => {
  if (error instanceof HttpError) return c.json({ error: error.message }, error.status);
  console.error(error);
  return c.json({ error: "Something went wrong, please try again" }, 500);
});

export default app;
