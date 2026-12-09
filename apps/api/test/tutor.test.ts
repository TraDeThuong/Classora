import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db";
import { calendars } from "../src/db/schema";
import { todayIso } from "../src/lib/dates";
import { createClass, createSession, enroll, isoDay, resetDb, signUp, type Client } from "./helpers";

afterAll(() => pool.end());

const PERIOD = "2025-03";

describe("recurring schedules", () => {
  let teacher: Client;
  let classId: number;

  beforeEach(async () => {
    await resetDb();
    teacher = await signUp("t@test.dev", "teacher");
    classId = (await createClass(teacher.profileId, { start_date: "2026-01-01", end_date: "2026-01-31" })).id;
  });

  it("creates one rule per weekday and generates its sessions", async () => {
    const created = await teacher.call("POST", "/api/teacher/schedule-rules", {
      class_id: classId,
      weekdays: [1, 3], // Mondays and Wednesdays of January 2026
      title: "Math",
      start_time: "18:00",
      end_time: "19:30",
      valid_from: "2026-01-01",
    });
    expect(created.status).toBe(201);
    expect(created.body.rules).toHaveLength(2);
    // Mondays: 5, 12, 19, 26; Wednesdays: 7, 14, 21, 28
    expect(created.body.sessions_created).toBe(8);

    const sessions = await teacher.call("GET", "/api/teacher/schedules?from=2026-01-01&to=2026-01-31");
    expect(sessions.body).toHaveLength(8);
    expect(sessions.body[0]).toMatchObject({ teaching_date: "2026-01-05", title: "Math" });

    const rules = await teacher.call("GET", `/api/teacher/classes/${classId}/schedule-rules`);
    expect(rules.body.map((r: { weekday: number }) => r.weekday)).toEqual([1, 3]);
  });

  it("rejects invalid rules", async () => {
    const base = { class_id: classId, title: "Math", valid_from: "2026-01-01" };
    expect(
      (await teacher.call("POST", "/api/teacher/schedule-rules", { ...base, weekdays: [], start_time: "18:00", end_time: "19:00" })).status,
    ).toBe(400);
    expect(
      (await teacher.call("POST", "/api/teacher/schedule-rules", { ...base, weekdays: [1], start_time: "19:00", end_time: "18:00" })).status,
    ).toBe(400);
  });

  it("editing and deleting a rule only touch future, unmarked sessions", async () => {
    const future = await createClass(teacher.profileId, { start_date: isoDay(-30), end_date: isoDay(60) });
    const student = await signUp("s@test.dev", "student");
    await enroll(future.id, student.profileId);

    const created = await teacher.call("POST", "/api/teacher/schedule-rules", {
      class_id: future.id,
      weekdays: [new Date().getDay()],
      title: "Physics",
      start_time: "18:00",
      end_time: "19:30",
      valid_from: isoDay(-28),
    });
    const rule = created.body.rules[0];
    const all = await db.select().from(calendars).where(eq(calendars.rule_id, rule.id));
    const past = all.filter((s) => s.teaching_date < todayIso());
    expect(past.length).toBeGreaterThan(0);

    // Mark one past session.
    const marked = await teacher.call("PUT", `/api/teacher/schedules/${past[0]!.id}/attendance`, {
      records: [{ student_id: student.profileId, status: "present" }],
    });
    expect(marked.status).toBe(200);

    const moved = await teacher.call("PATCH", `/api/teacher/schedule-rules/${rule.id}`, {
      weekday: (new Date().getDay() + 1) % 7,
      title: "Physics",
      start_time: "17:00",
      end_time: "18:30",
      valid_from: isoDay(-28),
    });
    expect(moved.status).toBe(200);
    const after = await db.select().from(calendars).where(eq(calendars.rule_id, rule.id));
    // Past sessions are kept as they were.
    expect(after.filter((s) => s.teaching_date < todayIso())).toHaveLength(past.length);
    expect(after.filter((s) => s.teaching_date >= todayIso()).every((s) => s.start_time === "17:00:00")).toBe(true);

    expect((await teacher.call("DELETE", `/api/teacher/schedule-rules/${rule.id}`)).status).toBe(204);
    const kept = await db.select().from(calendars).where(eq(calendars.class_id, future.id));
    expect(kept.length).toBe(past.length);
    expect(kept.every((s) => s.rule_id === null)).toBe(true);
  });

  it("reschedules a session into a make-up session", async () => {
    const session = await createSession(teacher.profileId, classId, "2026-01-10");
    const moved = await teacher.call("POST", `/api/teacher/schedules/${session.id}/reschedule`, {
      teaching_date: "2026-01-11",
      start_time: "09:00",
      end_time: "10:30",
    });
    expect(moved.status).toBe(201);
    expect(moved.body).toMatchObject({ teaching_date: "2026-01-11", rescheduled_from_id: session.id });

    const [original] = await db.select().from(calendars).where(eq(calendars.id, session.id));
    expect(original!.status).toBe("cancelled");
    // A cancelled session cannot be moved again.
    expect(
      (await teacher.call("POST", `/api/teacher/schedules/${session.id}/reschedule`, {
        teaching_date: "2026-01-12",
        start_time: "09:00",
        end_time: "10:30",
      })).status,
    ).toBe(409);
  });
});

describe("attendance", () => {
  let teacher: Client;
  let classId: number;
  let studentA: Client;
  let studentB: Client;

  beforeEach(async () => {
    await resetDb();
    teacher = await signUp("t@test.dev", "teacher");
    studentA = await signUp("a@test.dev", "student");
    studentB = await signUp("b@test.dev", "student");
    classId = (await createClass(teacher.profileId, { start_date: "2025-01-01", end_date: "2025-12-31" })).id;
    await enroll(classId, studentA.profileId);
    await enroll(classId, studentB.profileId);
  });

  it("shows the roster, saves marks and lets students see them", async () => {
    const session = await createSession(teacher.profileId, classId, "2025-03-03");
    const roster = await teacher.call("GET", `/api/teacher/schedules/${session.id}/attendance`);
    expect(roster.body.records).toHaveLength(2);
    expect(roster.body.records.every((r: { status: null }) => r.status === null)).toBe(true);

    const saved = await teacher.call("PUT", `/api/teacher/schedules/${session.id}/attendance`, {
      lesson_summary: "Fractions",
      records: [
        { student_id: studentA.profileId, status: "present", comment: "Great work" },
        { student_id: studentB.profileId, status: "absent" },
      ],
    });
    expect(saved.status).toBe(200);
    expect(saved.body.session).toMatchObject({ status: "completed", lesson_summary: "Fractions" });

    // Saving again updates instead of duplicating.
    await teacher.call("PUT", `/api/teacher/schedules/${session.id}/attendance`, {
      records: [{ student_id: studentB.profileId, status: "excused" }],
    });
    const grid = await teacher.call("GET", `/api/teacher/classes/${classId}/attendance?month=2025-03`);
    expect(grid.body.sessions).toHaveLength(1);
    const marks = Object.fromEntries(
      grid.body.students.map((s: { student_id: number; marks: Record<number, string> }) => [s.student_id, s.marks[session.id]]),
    );
    expect(marks).toEqual({ [studentA.profileId]: "present", [studentB.profileId]: "excused" });

    const mine = await studentA.call("GET", "/api/student/schedules");
    expect(mine.body[0]).toMatchObject({ attendance_status: "present", attendance_comment: "Great work" });
    const theirs = await studentB.call("GET", "/api/student/schedules");
    expect(theirs.body[0]).toMatchObject({ attendance_status: "excused", attendance_comment: null });
  });

  it("rejects outsiders, cancelled and future sessions", async () => {
    const outsider = await signUp("x@test.dev", "student");
    const session = await createSession(teacher.profileId, classId, "2025-03-03");
    expect(
      (await teacher.call("PUT", `/api/teacher/schedules/${session.id}/attendance`, {
        records: [{ student_id: outsider.profileId, status: "present" }],
      })).status,
    ).toBe(400);

    const cancelled = await createSession(teacher.profileId, classId, "2025-03-05", { status: "cancelled" });
    expect(
      (await teacher.call("PUT", `/api/teacher/schedules/${cancelled.id}/attendance`, { records: [] })).status,
    ).toBe(409);

    const futureClass = await createClass(teacher.profileId);
    const future = await createSession(teacher.profileId, futureClass.id, isoDay(5));
    expect(
      (await teacher.call("PUT", `/api/teacher/schedules/${future.id}/attendance`, { records: [] })).status,
    ).toBe(400);
  });
});

describe("tuition", () => {
  let teacher: Client;
  let studentA: Client;
  let studentB: Client;
  let classId: number;

  async function markMonth() {
    const days = ["2025-03-03", "2025-03-05", "2025-03-10", "2025-03-12"];
    const statuses = [
      ["present", "present"],
      ["present", "absent"],
      ["late", "excused"],
      ["present", "present"],
    ] as const;
    for (const [i, day] of days.entries()) {
      const session = await createSession(teacher.profileId, classId, day);
      await teacher.call("PUT", `/api/teacher/schedules/${session.id}/attendance`, {
        records: [
          { student_id: studentA.profileId, status: statuses[i]![0] },
          { student_id: studentB.profileId, status: statuses[i]![1] },
        ],
      });
    }
    // Cancelled sessions never count.
    await createSession(teacher.profileId, classId, "2025-03-17", { status: "cancelled" });
  }

  beforeEach(async () => {
    await resetDb();
    teacher = await signUp("t@test.dev", "teacher");
    studentA = await signUp("a@test.dev", "student");
    studentB = await signUp("b@test.dev", "student");
    classId = (
      await createClass(teacher.profileId, {
        start_date: "2025-01-01",
        end_date: "2025-12-31",
        billing_type: "per_session",
        fee_amount: 150_000,
      })
    ).id;
    await enroll(classId, studentA.profileId);
    await enroll(classId, studentB.profileId);
    await markMonth();
  });

  it("previews and generates per-session invoices", async () => {
    const preview = await teacher.call("GET", `/api/teacher/invoices/preview?class_id=${classId}&period=${PERIOD}`);
    expect(preview.status).toBe(200);
    const byStudent = Object.fromEntries(
      preview.body.map((l: { student_id: number; amount: number; sessions_count: number }) => [l.student_id, l]),
    );
    expect(byStudent[studentA.profileId]).toMatchObject({ sessions_count: 4, amount: 600_000 });
    expect(byStudent[studentB.profileId]).toMatchObject({ sessions_count: 2, amount: 300_000 });

    const generated = await teacher.call("POST", "/api/teacher/invoices/generate", { class_id: classId, period: PERIOD });
    expect(generated.body).toMatchObject({ created: 2, updated: 0 });

    // A per-student fee applies on regeneration of unpaid invoices.
    await teacher.call("PATCH", `/api/teacher/classes/${classId}/students/${studentB.profileId}/fee`, { fee_override: 100_000 });
    const again = await teacher.call("POST", "/api/teacher/invoices/generate", { class_id: classId, period: PERIOD });
    expect(again.body).toMatchObject({ created: 0, updated: 2 });
    const list = await teacher.call("GET", `/api/teacher/invoices?period=${PERIOD}`);
    const amounts = Object.fromEntries(list.body.map((i: { student_id: number; amount: number }) => [i.student_id, i.amount]));
    expect(amounts).toEqual({ [studentA.profileId]: 600_000, [studentB.profileId]: 200_000 });
  });

  it("charges unexcused absences when the class says so, and monthly fees", async () => {
    await teacher.call("PATCH", `/api/teacher/classes/${classId}/billing`, { charge_unexcused_absence: true });
    let preview = await teacher.call("GET", `/api/teacher/invoices/preview?class_id=${classId}&period=${PERIOD}`);
    const b = preview.body.find((l: { student_id: number }) => l.student_id === studentB.profileId);
    expect(b.sessions_count).toBe(3);

    await teacher.call("PATCH", `/api/teacher/classes/${classId}/billing`, { billing_type: "monthly", fee_amount: 1_200_000 });
    preview = await teacher.call("GET", `/api/teacher/invoices/preview?class_id=${classId}&period=${PERIOD}`);
    expect(preview.body.every((l: { amount: number }) => l.amount === 1_200_000)).toBe(true);
  });

  it("records partial and full payments and never overwrites paid invoices", async () => {
    await teacher.call("POST", "/api/teacher/invoices/generate", { class_id: classId, period: PERIOD });
    const list = await teacher.call("GET", `/api/teacher/invoices?period=${PERIOD}`);
    const invoice = list.body.find((i: { student_id: number }) => i.student_id === studentA.profileId);

    expect(
      (await teacher.call("POST", `/api/teacher/invoices/${invoice.id}/payments`, { amount: 700_000, method: "cash" })).status,
    ).toBe(400);

    const partial = await teacher.call("POST", `/api/teacher/invoices/${invoice.id}/payments`, { amount: 200_000, method: "cash" });
    expect(partial.status).toBe(201);
    expect(partial.body).toMatchObject({ status: "partial", paid_amount: 200_000 });

    // Partial invoices are skipped by regeneration.
    const again = await teacher.call("POST", "/api/teacher/invoices/generate", { class_id: classId, period: PERIOD });
    expect(again.body.skipped).toBe(1);

    // Cannot void while payments exist.
    expect((await teacher.call("POST", `/api/teacher/invoices/${invoice.id}/void`)).status).toBe(409);

    const full = await teacher.call("POST", `/api/teacher/invoices/${invoice.id}/payments`, { amount: 400_000, method: "transfer" });
    expect(full.body).toMatchObject({ status: "paid", paid_amount: 600_000 });
    expect(full.body.payments).toHaveLength(2);

    // Removing a payment reopens the invoice.
    const removed = await teacher.call("DELETE", `/api/teacher/payments/${full.body.payments[0].id}`);
    expect(removed.status).toBe(204);
    const reopened = await teacher.call("GET", `/api/teacher/invoices/${invoice.id}`);
    expect(reopened.body.status).toBe("partial");

    // Discounts recompute the amount but never go below what was paid.
    expect((await teacher.call("PATCH", `/api/teacher/invoices/${invoice.id}`, { discount: 500_000 })).status).toBe(400);
    const discounted = await teacher.call("PATCH", `/api/teacher/invoices/${invoice.id}`, { discount: 100_000 });
    expect(discounted.body).toMatchObject({ amount: 500_000, status: "partial" });

    const revenue = await teacher.call("GET", "/api/teacher/revenue?year=2025");
    expect(revenue.body).toEqual([{ period: PERIOD, billed: 800_000, collected: 200_000 }]);
  });

  it("students only see their own invoices, with the teacher's bank details", async () => {
    await teacher.call("PATCH", "/api/teacher/profile", {
      bank_bin: "970436",
      bank_account_no: "0123456789",
      bank_account_name: "NGUYEN VAN A",
    });
    await teacher.call("POST", "/api/teacher/invoices/generate", { class_id: classId, period: PERIOD });

    const mine = await studentA.call("GET", "/api/student/invoices");
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0]).toMatchObject({
      student_id: studentA.profileId,
      amount: 600_000,
      bank_bin: "970436",
      bank_account_no: "0123456789",
    });
    expect((await teacher.call("GET", "/api/student/invoices")).status).toBe(403);
  });

  it("other teachers cannot see or change any of it", async () => {
    await teacher.call("POST", "/api/teacher/invoices/generate", { class_id: classId, period: PERIOD });
    const invoiceId = (await teacher.call("GET", "/api/teacher/invoices")).body[0].id;
    const sessionId = (await teacher.call("GET", "/api/teacher/schedules")).body[0].id;
    const rule = await teacher.call("POST", "/api/teacher/schedule-rules", {
      class_id: classId, weekdays: [1], title: "Math", start_time: "18:00", end_time: "19:00", valid_from: "2025-04-01",
    });
    const ruleId = rule.body.rules[0].id;

    const other = await signUp("o@test.dev", "teacher");
    for (const path of ["/api/teacher/invoices", "/api/teacher/revenue?year=2025"]) {
      expect((await other.call("GET", path)).body, path).toEqual([]);
    }
    const blocked: [string, string, unknown?][] = [
      ["GET", `/api/teacher/invoices/${invoiceId}`],
      ["PATCH", `/api/teacher/invoices/${invoiceId}`, { discount: 1 }],
      ["POST", `/api/teacher/invoices/${invoiceId}/payments`, { amount: 1, method: "cash" }],
      ["POST", `/api/teacher/invoices/${invoiceId}/void`],
      ["GET", `/api/teacher/invoices/preview?class_id=${classId}&period=${PERIOD}`],
      ["POST", "/api/teacher/invoices/generate", { class_id: classId, period: PERIOD }],
      ["PATCH", `/api/teacher/classes/${classId}/billing`, { fee_amount: 1 }],
      ["PATCH", `/api/teacher/classes/${classId}/students/${studentA.profileId}/fee`, { fee_override: 1 }],
      ["GET", `/api/teacher/schedules/${sessionId}/attendance`],
      ["PUT", `/api/teacher/schedules/${sessionId}/attendance`, { records: [] }],
      ["POST", `/api/teacher/schedules/${sessionId}/reschedule`, { teaching_date: "2025-05-01", start_time: "08:00", end_time: "09:00" }],
      ["GET", `/api/teacher/classes/${classId}/attendance?month=${PERIOD}`],
      ["GET", `/api/teacher/classes/${classId}/schedule-rules`],
      ["PATCH", `/api/teacher/schedule-rules/${ruleId}`, { weekday: 2, title: "x", start_time: "08:00", end_time: "09:00", valid_from: "2025-04-01" }],
      ["DELETE", `/api/teacher/schedule-rules/${ruleId}`],
      ["POST", "/api/teacher/schedule-rules", { class_id: classId, weekdays: [1], title: "x", start_time: "08:00", end_time: "09:00", valid_from: "2025-04-01" }],
    ];
    for (const [method, path, body] of blocked) {
      expect((await other.call(method, path, body)).status, `${method} ${path}`).toBe(404);
    }
  });
});
