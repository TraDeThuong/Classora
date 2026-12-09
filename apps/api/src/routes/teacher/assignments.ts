import { and, desc, eq, inArray } from "drizzle-orm";
import { Hono } from "hono";
import {
  assignmentSchema,
  gradeResultSchema,
  updateAssignmentStatusSchema,
} from "@classora/shared/schemas";
import type { AssignmentResultRow } from "@classora/shared/types/results";
import { db } from "../../db";
import { assignments, classStudents, results, students } from "../../db/schema";
import { getDisplayResultStatus } from "../../lib/assignments";
import { badRequest, idParam, notFound, parseJson } from "../../lib/http";
import type { AppEnv } from "../../types";
import { getOwnedClass } from "./classes";

async function getOwnedAssignment(teacherId: number, assignmentId: number) {
  const [row] = await db
    .select()
    .from(assignments)
    .where(and(eq(assignments.id, assignmentId), eq(assignments.teacher_id, teacherId)));
  if (!row) throw notFound("Assignment could not be loaded");
  return row;
}

export const teacherAssignmentRoutes = new Hono<AppEnv>()
  .get("/assignments", async (c) => {
    const teacher = c.get("teacher");
    const classIdQuery = c.req.query("classId");
    const classId = classIdQuery ? Number(classIdQuery) : null;
    if (classId !== null && (!Number.isInteger(classId) || classId <= 0)) {
      throw badRequest("Invalid classId");
    }

    const rows = await db
      .select()
      .from(assignments)
      .where(
        and(
          eq(assignments.teacher_id, teacher.id),
          classId ? eq(assignments.class_id, classId) : undefined,
        ),
      )
      .orderBy(desc(assignments.created_at));
    return c.json(rows);
  })

  .post("/assignments", async (c) => {
    const teacher = c.get("teacher");
    const data = await parseJson(c, assignmentSchema);
    await getOwnedClass(teacher.id, data.class_id);

    const [created] = await db
      .insert(assignments)
      .values({ ...data, teacher_id: teacher.id })
      .returning();
    return c.json(created, 201);
  })

  .get("/assignments/:id", async (c) => {
    const teacher = c.get("teacher");
    const assignment = await getOwnedAssignment(teacher.id, idParam(c));
    return c.json({ ...assignment, teachers: { full_name: teacher.full_name } });
  })

  .put("/assignments/:id", async (c) => {
    const teacher = c.get("teacher");
    const assignmentId = idParam(c);
    const data = await parseJson(c, assignmentSchema);
    await getOwnedAssignment(teacher.id, assignmentId);
    await getOwnedClass(teacher.id, data.class_id);

    const [updated] = await db
      .update(assignments)
      .set(data)
      .where(and(eq(assignments.id, assignmentId), eq(assignments.teacher_id, teacher.id)))
      .returning();
    return c.json(updated);
  })

  .patch("/assignments/:id/status", async (c) => {
    const teacher = c.get("teacher");
    const assignmentId = idParam(c);
    const { status } = await parseJson(c, updateAssignmentStatusSchema);
    const assignment = await getOwnedAssignment(teacher.id, assignmentId);

    if (status === "published") {
      if (assignment.status === "archived") {
        throw badRequest("Archived assignments cannot be published directly");
      }
      if (assignment.due_date && assignment.due_date <= new Date()) {
        throw badRequest("Assignments past the due date cannot be published");
      }
    }

    const [updated] = await db
      .update(assignments)
      .set({ status })
      .where(eq(assignments.id, assignmentId))
      .returning();
    return c.json(updated);
  })

  .delete("/assignments/:id", async (c) => {
    const teacher = c.get("teacher");
    const assignmentId = idParam(c);
    await getOwnedAssignment(teacher.id, assignmentId);
    await db.delete(assignments).where(eq(assignments.id, assignmentId));
    return c.body(null, 204);
  })

  /* ---------- Results ---------- */

  .get("/assignments/:id/results", async (c) => {
    const teacher = c.get("teacher");
    const assignment = await getOwnedAssignment(teacher.id, idParam(c));

    const [enrolled, submissions] = await Promise.all([
      db
        .select({
          student_id: classStudents.student_id,
          full_name: students.full_name,
          email: students.email,
          avatar_url: students.avatar_url,
        })
        .from(classStudents)
        .innerJoin(students, eq(students.id, classStudents.student_id))
        .where(eq(classStudents.class_id, assignment.class_id))
        .orderBy(students.full_name),
      db.select().from(results).where(eq(results.assignment_id, assignment.id)),
    ]);

    const byStudent = new Map(submissions.map((result) => [result.student_id, result]));

    const rows = enrolled.map((student) => {
      const result = byStudent.get(student.student_id);
      return {
        result_id: result?.id ?? null,
        assignment_id: assignment.id,
        assignment_title: assignment.title,
        total_score: assignment.total_score,
        due_date: assignment.due_date?.toISOString() ?? null,
        student_id: student.student_id,
        student_name: student.full_name,
        student_email: student.email,
        avatar_url: student.avatar_url,
        score: result?.score ?? null,
        feedback: result?.feedback ?? null,
        submitted_at: result?.submitted_at?.toISOString() ?? null,
        status: getDisplayResultStatus(result, assignment.due_date),
        answers: result?.answers ?? [],
        questions: assignment.questions,
        isVirtual: !result,
      } satisfies AssignmentResultRow;
    });

    return c.json(rows);
  })

  .patch("/results/:id/grade", async (c) => {
    const teacher = c.get("teacher");
    const resultId = idParam(c);
    const { score, feedback } = await parseJson(c, gradeResultSchema);

    const [row] = await db
      .select({ id: results.id, total_score: assignments.total_score })
      .from(results)
      .innerJoin(assignments, eq(assignments.id, results.assignment_id))
      .where(and(eq(results.id, resultId), eq(assignments.teacher_id, teacher.id)));
    if (!row) throw notFound("Result could not be found");
    if (score > row.total_score) {
      throw badRequest(`Score cannot be higher than ${row.total_score}`);
    }

    const [updated] = await db
      .update(results)
      .set({ score, feedback, status: "graded" })
      .where(eq(results.id, resultId))
      .returning();
    return c.json(updated);
  })

  .get("/results", async (c) => {
    const teacher = c.get("teacher");
    const ownIds = db
      .select({ id: assignments.id })
      .from(assignments)
      .where(eq(assignments.teacher_id, teacher.id));

    const rows = await db.select().from(results).where(inArray(results.assignment_id, ownIds));
    return c.json(rows);
  });
