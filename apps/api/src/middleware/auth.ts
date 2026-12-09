import { eq } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { ERRORS } from "@classora/shared/constants";
import { auth } from "../auth";
import { db } from "../db";
import { students, teachers } from "../db/schema";
import { forbidden, unauthorized } from "../lib/http";
import type { AppEnv } from "../types";

/** Loads the Better Auth session (if any) for every request. */
export const sessionMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  c.set("user", session?.user ?? null);
  c.set("session", session?.session ?? null);
  await next();
});

export const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.get("user")) throw unauthorized();
  await next();
});

export async function findTeacherByUserId(userId: string) {
  const [teacher] = await db.select().from(teachers).where(eq(teachers.user_id, userId));
  return teacher ?? null;
}

export async function findStudentByUserId(userId: string) {
  const [student] = await db.select().from(students).where(eq(students.user_id, userId));
  return student ?? null;
}

/** Replaces the old RLS: every teacher route runs as exactly one teacher. */
export const requireTeacher = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.get("user");
  if (!user) throw unauthorized();

  const teacher = await findTeacherByUserId(user.id);
  if (!teacher) throw forbidden(ERRORS.studentInTeacherPortal);

  c.set("teacher", teacher);
  await next();
});

export const requireStudent = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.get("user");
  if (!user) throw unauthorized();

  const student = await findStudentByUserId(user.id);
  if (!student) throw forbidden(ERRORS.teacherInStudentPortal);
  if (student.status === "banned") throw forbidden("This student account has been banned");

  c.set("student", student);
  await next();
});
