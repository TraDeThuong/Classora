import { and, asc, eq, gte, inArray, isNotNull, lte, or, sql } from "drizzle-orm";
import { Hono } from "hono";
import { periodSchema, saveAttendanceSchema } from "@classora/shared/schemas";
import type {
  AttendanceRow,
  ClassAttendanceMonth,
  SessionAttendance,
} from "@classora/shared/types/attendance";
import { db } from "../../db";
import { attendance, calendars, classStudents, classes, students } from "../../db/schema";
import { todayIso } from "../../lib/dates";
import { badRequest, conflict, idParam, notFound, parse, parseJson } from "../../lib/http";
import { periodRange } from "../../lib/schedules";
import type { AppEnv } from "../../types";
import { getOwnedClass } from "./classes";

/**
 * A session plus its roster: active students of the class, and anyone who
 * already has a mark for it (even if they left the class since).
 */
async function loadSessionAttendance(teacherId: number, sessionId: number): Promise<SessionAttendance> {
  const [session] = await db
    .select({
      id: calendars.id,
      class_id: calendars.class_id,
      class_name: classes.class_name,
      title: calendars.title,
      teaching_date: calendars.teaching_date,
      start_time: calendars.start_time,
      end_time: calendars.end_time,
      status: calendars.status,
      lesson_summary: calendars.lesson_summary,
    })
    .from(calendars)
    .innerJoin(classes, eq(classes.id, calendars.class_id))
    .where(and(eq(calendars.id, sessionId), eq(calendars.teacher_id, teacherId)));
  if (!session) throw notFound("Schedule could not be found");

  const records: AttendanceRow[] = await db
    .select({
      student_id: students.id,
      full_name: students.full_name,
      email: students.email,
      avatar_url: students.avatar_url,
      status: attendance.status,
      comment: attendance.comment,
    })
    .from(classStudents)
    .innerJoin(students, eq(students.id, classStudents.student_id))
    .leftJoin(
      attendance,
      and(eq(attendance.calendar_id, session.id), eq(attendance.student_id, students.id)),
    )
    .where(
      and(
        eq(classStudents.class_id, session.class_id),
        or(eq(classStudents.status, "active"), isNotNull(attendance.id)),
      ),
    )
    .orderBy(asc(students.full_name));

  return { session, records };
}

export const teacherAttendanceRoutes = new Hono<AppEnv>()
  .get("/schedules/:id/attendance", async (c) => {
    return c.json(await loadSessionAttendance(c.get("teacher").id, idParam(c)));
  })

  /** Save every mark at once; the session becomes "completed". */
  .put("/schedules/:id/attendance", async (c) => {
    const teacher = c.get("teacher");
    const sessionId = idParam(c);
    const { lesson_summary, records } = await parseJson(c, saveAttendanceSchema);

    await db.transaction(async (tx) => {
      const [session] = await tx
        .select()
        .from(calendars)
        .where(and(eq(calendars.id, sessionId), eq(calendars.teacher_id, teacher.id)))
        .for("update");
      if (!session) throw notFound("Schedule could not be found");
      if (session.status === "cancelled") {
        throw conflict("Attendance cannot be taken for a cancelled session");
      }
      if (session.teaching_date > todayIso()) {
        throw badRequest("Attendance can only be taken on or after the session date");
      }

      const studentIds = [...new Set(records.map((r) => r.student_id))];
      if (studentIds.length !== records.length) throw badRequest("Each student can only be marked once");

      if (studentIds.length) {
        const enrolled = await tx
          .select({ id: classStudents.student_id })
          .from(classStudents)
          .where(
            and(
              eq(classStudents.class_id, session.class_id),
              inArray(classStudents.student_id, studentIds),
            ),
          );
        if (enrolled.length !== studentIds.length) {
          throw badRequest("Some students are not in this class");
        }

        await tx
          .insert(attendance)
          .values(records.map((r) => ({ ...r, calendar_id: session.id })))
          .onConflictDoUpdate({
            target: [attendance.calendar_id, attendance.student_id],
            set: {
              status: sql`excluded.status`,
              comment: sql`excluded.comment`,
              updated_at: sql`now()`,
            },
          });
      }

      await tx
        .update(calendars)
        .set({ lesson_summary, status: "completed" })
        .where(eq(calendars.id, session.id));
    });

    return c.json(await loadSessionAttendance(teacher.id, sessionId));
  })

  /** Month grid for a class: sessions × students. */
  .get("/classes/:id/attendance", async (c) => {
    const teacher = c.get("teacher");
    const classId = idParam(c);
    await getOwnedClass(teacher.id, classId);
    const month = parse(periodSchema, c.req.query("month") ?? todayIso().slice(0, 7));
    const { from, to } = periodRange(month);

    const sessions = await db
      .select({
        id: calendars.id,
        teaching_date: calendars.teaching_date,
        start_time: calendars.start_time,
        status: calendars.status,
      })
      .from(calendars)
      .where(
        and(
          eq(calendars.class_id, classId),
          gte(calendars.teaching_date, from),
          lte(calendars.teaching_date, to),
        ),
      )
      .orderBy(asc(calendars.teaching_date), asc(calendars.start_time));

    const roster = await db
      .select({
        student_id: students.id,
        full_name: students.full_name,
        email: students.email,
        status: classStudents.status,
      })
      .from(classStudents)
      .innerJoin(students, eq(students.id, classStudents.student_id))
      .where(eq(classStudents.class_id, classId))
      .orderBy(asc(students.full_name));

    const marks = sessions.length
      ? await db
          .select({
            calendar_id: attendance.calendar_id,
            student_id: attendance.student_id,
            status: attendance.status,
          })
          .from(attendance)
          .where(
            inArray(
              attendance.calendar_id,
              sessions.map((s) => s.id),
            ),
          )
      : [];

    const byStudent = new Map<number, ClassAttendanceMonth["students"][number]>();
    for (const row of roster) {
      byStudent.set(row.student_id, {
        student_id: row.student_id,
        full_name: row.full_name,
        email: row.email,
        marks: {},
      });
    }
    for (const mark of marks) {
      const entry = byStudent.get(mark.student_id);
      if (entry) entry.marks[mark.calendar_id] = mark.status;
    }

    // Students who left and have no marks this month are not shown.
    const activeIds = new Set(roster.filter((r) => r.status === "active").map((r) => r.student_id));
    const result: ClassAttendanceMonth = {
      sessions,
      students: [...byStudent.values()].filter(
        (s) => activeIds.has(s.student_id) || Object.keys(s.marks).length > 0,
      ),
    };
    return c.json(result);
  });
