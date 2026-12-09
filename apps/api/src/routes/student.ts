import { and, asc, count, desc, eq, inArray, isNull, lte, ne, or, sql } from "drizzle-orm";
import { Hono } from "hono";
import {
  joinClassSchema,
  submitAssignmentSchema,
  updateStudentProfileSchema,
} from "@classora/shared/schemas";
import type { StudentInvoice } from "@classora/shared/types/billing";
import type { StudentAssignment } from "@classora/shared/types/results";
import type { StudentSchedule } from "@classora/shared/types/schedule";
import type { StudentClass } from "@classora/shared/types/students";
import { db } from "../db";
import {
  assignments,
  attendance,
  calendars,
  classStudents,
  classes,
  invoices,
  results,
  students,
  teachers,
} from "../db/schema";
import {
  getStudentAssignmentStatus,
  normalizeAnswers,
  sanitizeQuestions,
} from "../lib/assignments";
import { isPast } from "../lib/dates";
import { badRequest, conflict, idParam, isUniqueViolation, notFound, parseJson } from "../lib/http";
import type { AppEnv } from "../types";

/** Classes the student is actively enrolled in. */
function activeClassIds(studentId: number) {
  return db
    .select({ id: classStudents.class_id })
    .from(classStudents)
    .where(and(eq(classStudents.student_id, studentId), eq(classStudents.status, "active")));
}

/**
 * Published assignments in the student's classes whose publish time has
 * passed, with the student's own result. The answer key is stripped here.
 */
async function loadStudentAssignments(
  studentId: number,
  assignmentId?: number,
): Promise<StudentAssignment[]> {
  const now = new Date();

  const rows = await db
    .select({
      assignment: assignments,
      class_name: classes.class_name,
      teacher_name: teachers.full_name,
    })
    .from(assignments)
    .innerJoin(classes, eq(classes.id, assignments.class_id))
    .innerJoin(teachers, eq(teachers.id, classes.teacher_id))
    .where(
      and(
        inArray(assignments.class_id, activeClassIds(studentId)),
        eq(assignments.status, "published"),
        or(isNull(assignments.published_at), lte(assignments.published_at, now)),
        assignmentId ? eq(assignments.id, assignmentId) : undefined,
      ),
    )
    .orderBy(sql`${assignments.due_date} asc nulls last`, asc(assignments.id));

  if (!rows.length) return [];

  const ownResults = await db
    .select()
    .from(results)
    .where(
      and(
        eq(results.student_id, studentId),
        inArray(
          results.assignment_id,
          rows.map((row) => row.assignment.id),
        ),
      ),
    );
  const byAssignment = new Map(ownResults.map((result) => [result.assignment_id, result]));

  return rows.map(({ assignment, class_name, teacher_name }) => {
    const result = byAssignment.get(assignment.id);
    return {
      id: assignment.id,
      class_id: assignment.class_id,
      class_name,
      title: assignment.title,
      description: assignment.description,
      type: assignment.type,
      total_score: assignment.total_score,
      due_date: assignment.due_date?.toISOString() ?? null,
      allow_late_submit: assignment.allow_late_submit,
      published_at: assignment.published_at?.toISOString() ?? null,
      questions: sanitizeQuestions(assignment.questions),
      teacher_name,
      result_id: result?.id ?? null,
      score: result?.score ?? null,
      feedback: result?.feedback ?? null,
      submitted_at: result?.submitted_at?.toISOString() ?? null,
      result_status: result?.status ?? null,
      student_status: getStudentAssignmentStatus(assignment, result, now),
      answers: result?.answers ?? [],
    };
  });
}

export const studentRoutes = new Hono<AppEnv>()
  .patch("/profile", async (c) => {
    const student = c.get("student");
    const data = await parseJson(c, updateStudentProfileSchema);
    const [updated] = await db
      .update(students)
      .set(data)
      .where(eq(students.id, student.id))
      .returning();
    return c.json(updated);
  })

  /* ---------- Classes ---------- */

  .get("/classes", async (c) => {
    const student = c.get("student");
    const rows = await db
      .select({
        enrollment_id: classStudents.id,
        enrollment_status: classStudents.status,
        class_id: classes.id,
        class_name: classes.class_name,
        class_code: classes.class_code,
        description: classes.description,
        room: classes.room,
        thumbnail: classes.thumbnail,
        start_date: classes.start_date,
        end_date: classes.end_date,
        class_status: classes.status,
        teacher_name: teachers.full_name,
      })
      .from(classStudents)
      .innerJoin(classes, eq(classes.id, classStudents.class_id))
      .innerJoin(teachers, eq(teachers.id, classes.teacher_id))
      .where(eq(classStudents.student_id, student.id))
      .orderBy(asc(classes.start_date));

    return c.json(rows satisfies StudentClass[]);
  })

  .post("/classes/join", async (c) => {
    const student = c.get("student");
    const { classCode } = await parseJson(c, joinClassSchema);
    const code = classCode.toUpperCase();

    try {
      const joined = await db.transaction(async (tx) => {
        const [classRow] = await tx
          .select()
          .from(classes)
          .where(eq(classes.class_code, code))
          .for("update");
        if (!classRow) throw notFound("Class code was not found");
        if (classRow.status === "archived") throw badRequest("Archived classes cannot be joined");

        const [existing] = await tx
          .select({ id: classStudents.id })
          .from(classStudents)
          .where(
            and(eq(classStudents.class_id, classRow.id), eq(classStudents.student_id, student.id)),
          );
        if (existing) throw conflict("You already joined this class");

        const [{ value: enrolled }] = await tx
          .select({ value: count() })
          .from(classStudents)
          .where(eq(classStudents.class_id, classRow.id));
        if (enrolled >= classRow.max_students) throw badRequest("Class is full");

        const [row] = await tx
          .insert(classStudents)
          .values({ class_id: classRow.id, student_id: student.id, status: "active" })
          .returning();
        return row;
      });
      return c.json(joined, 201);
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict("You already joined this class");
      throw error;
    }
  })

  /* ---------- Assignments and results ---------- */

  .get("/assignments", async (c) => {
    return c.json(await loadStudentAssignments(c.get("student").id));
  })

  .get("/assignments/:id", async (c) => {
    const [assignment] = await loadStudentAssignments(c.get("student").id, idParam(c));
    if (!assignment) throw notFound("Assignment could not be loaded");
    return c.json(assignment);
  })

  .post("/assignments/:id/submit", async (c) => {
    const student = c.get("student");
    const assignmentId = idParam(c);
    const { answers } = await parseJson(c, submitAssignmentSchema);

    const [visible] = await loadStudentAssignments(student.id, assignmentId);
    if (!visible) throw notFound("Assignment could not be loaded");

    // Need the real questions (with answer key) to validate and score.
    const [assignment] = await db.select().from(assignments).where(eq(assignments.id, assignmentId));
    if (!assignment) throw notFound("Assignment could not be loaded");

    const now = new Date();
    const pastDue = isPast(assignment.due_date, now);
    if (pastDue && !assignment.allow_late_submit) {
      throw badRequest("This assignment no longer accepts submissions");
    }
    if (visible.result_status === "graded") {
      throw badRequest("Graded assignments cannot be resubmitted");
    }

    const values = {
      assignment_id: assignmentId,
      student_id: student.id,
      answers: normalizeAnswers(assignment.questions, answers),
      feedback: null,
      score: null,
      status: pastDue ? ("late" as const) : ("pending" as const),
      submitted_at: now,
    };

    // The WHERE stops a resubmit from overwriting a grade given in between.
    const [saved] = await db
      .insert(results)
      .values(values)
      .onConflictDoUpdate({
        target: [results.assignment_id, results.student_id],
        set: {
          answers: values.answers,
          feedback: null,
          score: null,
          status: values.status,
          submitted_at: values.submitted_at,
        },
        setWhere: ne(results.status, "graded"),
      })
      .returning();
    if (!saved) throw badRequest("Graded assignments cannot be resubmitted");

    return c.json(saved);
  })

  .get("/results", async (c) => {
    const all = await loadStudentAssignments(c.get("student").id);
    return c.json(all.filter((assignment) => assignment.result_id));
  })

  /* ---------- Schedules ---------- */

  .get("/schedules", async (c) => {
    const student = c.get("student");
    const rows = await db
      .select({
        id: calendars.id,
        class_id: calendars.class_id,
        class_name: classes.class_name,
        class_code: classes.class_code,
        teacher_name: teachers.full_name,
        title: calendars.title,
        note: calendars.note,
        teaching_date: calendars.teaching_date,
        start_time: calendars.start_time,
        end_time: calendars.end_time,
        location: calendars.location,
        status: calendars.status,
        lesson_summary: calendars.lesson_summary,
        attendance_status: attendance.status,
        attendance_comment: attendance.comment,
      })
      .from(calendars)
      .innerJoin(classes, eq(classes.id, calendars.class_id))
      .innerJoin(teachers, eq(teachers.id, classes.teacher_id))
      .leftJoin(
        attendance,
        and(eq(attendance.calendar_id, calendars.id), eq(attendance.student_id, student.id)),
      )
      .where(inArray(calendars.class_id, activeClassIds(student.id)))
      .orderBy(asc(calendars.teaching_date), asc(calendars.start_time));

    return c.json(rows satisfies StudentSchedule[]);
  })

  /* ---------- Tuition ---------- */

  .get("/invoices", async (c) => {
    const student = c.get("student");
    const rows = await db
      .select({
        id: invoices.id,
        created_at: invoices.created_at,
        teacher_id: invoices.teacher_id,
        class_id: invoices.class_id,
        student_id: invoices.student_id,
        period: invoices.period,
        billing_type: invoices.billing_type,
        sessions_count: invoices.sessions_count,
        unit_price: invoices.unit_price,
        discount: invoices.discount,
        amount: invoices.amount,
        paid_amount: invoices.paid_amount,
        status: invoices.status,
        due_date: invoices.due_date,
        note: invoices.note,
        class_name: classes.class_name,
        student_name: students.full_name,
        student_email: students.email,
        teacher_name: teachers.full_name,
        bank_bin: teachers.bank_bin,
        bank_account_no: teachers.bank_account_no,
        bank_account_name: teachers.bank_account_name,
      })
      .from(invoices)
      .innerJoin(classes, eq(classes.id, invoices.class_id))
      .innerJoin(teachers, eq(teachers.id, invoices.teacher_id))
      .innerJoin(students, eq(students.id, invoices.student_id))
      .where(and(eq(invoices.student_id, student.id), ne(invoices.status, "void")))
      .orderBy(desc(invoices.period), asc(classes.class_name));

    return c.json(
      rows.map((r) => ({ ...r, created_at: r.created_at.toISOString() })) satisfies StudentInvoice[],
    );
  });
