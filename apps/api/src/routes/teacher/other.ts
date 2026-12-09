import { and, desc, eq, isNotNull } from "drizzle-orm";
import { Hono } from "hono";
import { updateTeacherProfileSchema } from "@classora/shared/schemas";
import type { TeacherStudentActivity } from "@classora/shared/types/activity";
import type { TeacherStudent } from "@classora/shared/types/students";
import { db } from "../../db";
import {
  assignments,
  classStudents,
  classes,
  results,
  students,
  teachers,
} from "../../db/schema";
import { parseJson } from "../../lib/http";
import type { AppEnv } from "../../types";
import { studentPublicColumns } from "./classes";

export const teacherOtherRoutes = new Hono<AppEnv>()
  /* ---------- Profile ---------- */

  .patch("/profile", async (c) => {
    const teacher = c.get("teacher");
    const data = await parseJson(c, updateTeacherProfileSchema);
    const [updated] = await db
      .update(teachers)
      .set(data)
      .where(eq(teachers.id, teacher.id))
      .returning();
    return c.json(updated);
  })

  /* ---------- Every student across my classes ---------- */

  .get("/students", async (c) => {
    const teacher = c.get("teacher");
    const rows = await db
      .select({
        class_id: classes.id,
        class_name: classes.class_name,
        class_code: classes.class_code,
        enrollment_status: classStudents.status,
        student: studentPublicColumns,
      })
      .from(classes)
      .innerJoin(classStudents, eq(classStudents.class_id, classes.id))
      .innerJoin(students, eq(students.id, classStudents.student_id))
      .where(eq(classes.teacher_id, teacher.id))
      .orderBy(students.full_name);

    const byStudent = new Map<number, TeacherStudent>();
    for (const row of rows) {
      const studentClass = {
        id: row.class_id,
        class_name: row.class_name,
        class_code: row.class_code,
        status: row.enrollment_status,
      };
      const existing = byStudent.get(row.student.id);
      if (existing) {
        existing.classes.push(studentClass);
        existing.class_count = existing.classes.length;
      } else {
        byStudent.set(row.student.id, {
          ...row.student,
          created_at: row.student.created_at.toISOString(),
          user_id: null,
          classes: [studentClass],
          class_count: 1,
        });
      }
    }

    return c.json([...byStudent.values()]);
  })

  /* ---------- Dashboard activity ---------- */

  .get("/activity", async (c) => {
    const teacher = c.get("teacher");

    const [joined, submitted] = await Promise.all([
      db
        .select({
          id: classStudents.id,
          class_id: classStudents.class_id,
          created_at: classStudents.created_at,
          full_name: students.full_name,
          email: students.email,
          avatar_url: students.avatar_url,
          class_name: classes.class_name,
        })
        .from(classStudents)
        .innerJoin(classes, eq(classes.id, classStudents.class_id))
        .innerJoin(students, eq(students.id, classStudents.student_id))
        .where(eq(classes.teacher_id, teacher.id))
        .orderBy(desc(classStudents.created_at))
        .limit(10),
      db
        .select({
          id: results.id,
          assignment_id: results.assignment_id,
          submitted_at: results.submitted_at,
          status: results.status,
          full_name: students.full_name,
          email: students.email,
          avatar_url: students.avatar_url,
          title: assignments.title,
          class_name: classes.class_name,
        })
        .from(results)
        .innerJoin(assignments, eq(assignments.id, results.assignment_id))
        .innerJoin(classes, eq(classes.id, assignments.class_id))
        .innerJoin(students, eq(students.id, results.student_id))
        .where(and(eq(assignments.teacher_id, teacher.id), isNotNull(results.submitted_at)))
        .orderBy(desc(results.submitted_at))
        .limit(10),
    ]);

    const activity: TeacherStudentActivity[] = [
      ...joined.map((row) => ({
        id: `joined-${row.id}`,
        type: "joined_class" as const,
        classId: row.class_id,
        studentName: row.full_name || row.email,
        studentEmail: row.email,
        studentAvatar: row.avatar_url,
        className: row.class_name,
        createdAt: row.created_at.toISOString(),
      })),
      ...submitted.map((row) => ({
        id: `submitted-${row.id}`,
        type: "submitted_assignment" as const,
        assignmentId: row.assignment_id,
        studentName: row.full_name || row.email,
        studentEmail: row.email,
        studentAvatar: row.avatar_url,
        className: row.class_name,
        assignmentTitle: row.title,
        status: row.status,
        createdAt: row.submitted_at!.toISOString(),
      })),
    ];

    activity.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return c.json(activity.slice(0, 10));
  });
