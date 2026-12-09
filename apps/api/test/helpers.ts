import { sql } from "drizzle-orm";
import app from "../src/app";
import { db } from "../src/db";
import { assignments, calendars, classStudents, classes } from "../src/db/schema";
import type { AssignmentQuestion } from "@classora/shared/types/assignments";

export const ORIGIN = "http://localhost:5173";

export async function resetDb() {
  await db.execute(sql`
    TRUNCATE auth_users, auth_sessions, auth_accounts, auth_verifications,
             teachers, students, classes, class_students, assignments, results, calendars,
             schedule_rules, attendance, invoices, payments
    RESTART IDENTITY CASCADE
  `);
}

export interface Client {
  cookie: string;
  profileId: number;
  call: <T = any>(method: string, path: string, body?: unknown) => Promise<{ status: number; body: T }>;
}

export async function call<T = any>(
  cookie: string | null,
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; body: T }> {
  const isForm = body instanceof FormData;
  const headers: Record<string, string> = { Origin: ORIGIN };
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";

  const response = await app.request(path, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

/** Sign up through Better Auth, keep the session cookie, then take a role. */
export async function signUp(email: string, role: "teacher" | "student" | null): Promise<Client> {
  const response = await app.request("/api/auth/sign-up/email", {
    method: "POST",
    headers: { Origin: ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "Password123!", name: email.split("@")[0] }),
  });
  if (response.status !== 200) throw new Error(`sign-up failed: ${await response.text()}`);

  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");

  let profileId = 0;
  if (role) {
    const claimed = await call(cookie, "POST", "/api/account/claim-role", { role });
    if (claimed.status >= 300) throw new Error(`claim failed: ${JSON.stringify(claimed.body)}`);
    profileId = claimed.body.id;
  }

  return {
    cookie,
    profileId,
    call: (method, path, body) => call(cookie, method, path, body),
  };
}

const DAY = 24 * 60 * 60 * 1000;
export const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);
export const isoDay = (days: number) => daysFromNow(days).toISOString().slice(0, 10);

export async function createClass(teacherId: number, overrides: Partial<typeof classes.$inferInsert> = {}) {
  const [row] = await db
    .insert(classes)
    .values({
      teacher_id: teacherId,
      class_name: "Test class",
      class_code: `CLS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      max_students: 30,
      start_date: isoDay(-10),
      end_date: isoDay(30),
      ...overrides,
    })
    .returning();
  return row!;
}

export async function enroll(classId: number, studentId: number) {
  await db.insert(classStudents).values({ class_id: classId, student_id: studentId });
}

export const QUESTIONS: AssignmentQuestion[] = [
  { id: "q1", order: 1, type: "mcq", questionText: "2 + 2?", points: 4, options: ["3", "4", "5"], correctAnswer: 1 },
  { id: "q2", order: 2, type: "essay", questionText: "Explain.", points: 6 },
];

export async function createAssignment(
  teacherId: number,
  classId: number,
  overrides: Partial<typeof assignments.$inferInsert> = {},
) {
  const [row] = await db
    .insert(assignments)
    .values({
      teacher_id: teacherId,
      class_id: classId,
      title: "Quiz",
      type: "mixed",
      total_score: 10,
      status: "published",
      due_date: daysFromNow(3),
      questions: QUESTIONS,
      ...overrides,
    })
    .returning();
  return row!;
}

export async function createSchedule(teacherId: number, classId: number) {
  const [row] = await db
    .insert(calendars)
    .values({
      teacher_id: teacherId,
      class_id: classId,
      title: "Lesson",
      teaching_date: isoDay(1),
      start_time: "08:00",
      end_time: "10:00",
    })
    .returning();
  return row!;
}

/** A single session on a given day (YYYY-MM-DD). */
export async function createSession(
  teacherId: number,
  classId: number,
  teachingDate: string,
  overrides: Partial<typeof calendars.$inferInsert> = {},
) {
  const [row] = await db
    .insert(calendars)
    .values({
      teacher_id: teacherId,
      class_id: classId,
      title: "Lesson",
      teaching_date: teachingDate,
      start_time: "18:00",
      end_time: "19:30",
      ...overrides,
    })
    .returning();
  return row!;
}

/** Smallest valid PNG (1×1). */
export const PNG_BYTES = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  ),
  (char) => char.charCodeAt(0),
);
