import { and, count, desc, eq, ilike, notInArray } from "drizzle-orm";
import { Hono } from "hono";
import {
  addStudentToClassSchema,
  createClassSchema,
  updateClassSchema,
  updateClassStatusSchema,
} from "@classora/shared/schemas";
import { db, type Tx } from "../../db";
import { classStudents, classes, students } from "../../db/schema";
import { computeClassStatus, generateClassCode } from "../../lib/classes";
import {
  badRequest,
  conflict,
  idParam,
  isUniqueViolation,
  notFound,
  parse,
  parseJson,
} from "../../lib/http";
import { deleteImage, storeImage } from "../../lib/storage";
import type { AppEnv } from "../../types";

export async function getOwnedClass(teacherId: number, classId: number, tx: Tx | typeof db = db) {
  const [row] = await tx
    .select()
    .from(classes)
    .where(and(eq(classes.id, classId), eq(classes.teacher_id, teacherId)));
  // 404 rather than 403 so other teachers' class ids are not revealed.
  if (!row) throw notFound("Class could not be loaded");
  return row;
}

/** Student columns a teacher may see (no auth user id). */
export const studentPublicColumns = {
  id: students.id,
  created_at: students.created_at,
  full_name: students.full_name,
  email: students.email,
  avatar_url: students.avatar_url,
  date_of_birth: students.date_of_birth,
  status: students.status,
};

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

export const teacherClassRoutes = new Hono<AppEnv>()
  .get("/classes", async (c) => {
    const teacher = c.get("teacher");
    const rows = await db
      .select()
      .from(classes)
      .where(eq(classes.teacher_id, teacher.id))
      .orderBy(desc(classes.created_at));

    // Status follows the dates; store it so the student portal agrees.
    return c.json(
      await Promise.all(
        rows.map(async (row) => {
          const status = computeClassStatus(row);
          if (status === row.status) return row;
          const [updated] = await db
            .update(classes)
            .set({ status })
            .where(eq(classes.id, row.id))
            .returning();
          return updated ?? { ...row, status };
        }),
      ),
    );
  })

  .post("/classes", async (c) => {
    const teacher = c.get("teacher");
    const body = await c.req.parseBody();
    const fields = parse(createClassSchema, body);

    const image = await storeImage(body.thumbnail, "thumbnails");

    try {
      // Codes are random; retry on the rare collision with an existing one.
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const [created] = await db
            .insert(classes)
            .values({
              ...fields,
              teacher_id: teacher.id,
              class_code: generateClassCode(),
              thumbnail: image.url,
            })
            .returning();
          return c.json(created, 201);
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
        }
      }
      throw conflict("Could not generate a unique class code, please try again");
    } catch (error) {
      await deleteImage(image.key);
      throw error;
    }
  })

  .get("/classes/:id", async (c) => {
    const teacher = c.get("teacher");
    return c.json(await getOwnedClass(teacher.id, idParam(c)));
  })

  .patch("/classes/:id", async (c) => {
    const teacher = c.get("teacher");
    const classId = idParam(c);
    const data = await parseJson(c, updateClassSchema);
    await getOwnedClass(teacher.id, classId);

    const [{ value: enrolled }] = await db
      .select({ value: count() })
      .from(classStudents)
      .where(eq(classStudents.class_id, classId));
    if (data.max_students < enrolled) {
      throw badRequest(`This class already has ${enrolled} students`);
    }

    const [updated] = await db
      .update(classes)
      .set(data)
      .where(and(eq(classes.id, classId), eq(classes.teacher_id, teacher.id)))
      .returning();
    return c.json(updated);
  })

  .patch("/classes/:id/status", async (c) => {
    const teacher = c.get("teacher");
    const classId = idParam(c);
    const { status } = await parseJson(c, updateClassStatusSchema);
    await getOwnedClass(teacher.id, classId);

    const [updated] = await db
      .update(classes)
      .set({ status })
      .where(and(eq(classes.id, classId), eq(classes.teacher_id, teacher.id)))
      .returning();
    return c.json(updated);
  })

  /* ---------- Students in a class ---------- */

  .get("/classes/:id/students", async (c) => {
    const teacher = c.get("teacher");
    const classId = idParam(c);
    await getOwnedClass(teacher.id, classId);

    const rows = await db
      .select({
        id: classStudents.id,
        class_id: classStudents.class_id,
        student_id: classStudents.student_id,
        status: classStudents.status,
        fee_override: classStudents.fee_override,
        students: studentPublicColumns,
      })
      .from(classStudents)
      .innerJoin(students, eq(students.id, classStudents.student_id))
      .where(eq(classStudents.class_id, classId))
      .orderBy(classStudents.created_at);

    return c.json(rows);
  })

  .get("/classes/:id/student-search", async (c) => {
    const teacher = c.get("teacher");
    const classId = idParam(c);
    await getOwnedClass(teacher.id, classId);

    const email = (c.req.query("email") ?? "").trim().toLowerCase();
    if (email.length < 2) return c.json([]);

    const alreadyIn = db
      .select({ id: classStudents.student_id })
      .from(classStudents)
      .where(eq(classStudents.class_id, classId));

    const rows = await db
      .select({
        id: students.id,
        full_name: students.full_name,
        email: students.email,
        avatar_url: students.avatar_url,
        status: students.status,
      })
      .from(students)
      .where(
        and(
          ilike(students.email, `%${escapeLike(email)}%`),
          eq(students.status, "active"),
          notInArray(students.id, alreadyIn),
        ),
      )
      .limit(5);

    return c.json(rows);
  })

  .post("/classes/:id/students", async (c) => {
    const teacher = c.get("teacher");
    const classId = idParam(c);
    const { studentId } = await parseJson(c, addStudentToClassSchema);

    try {
      const created = await db.transaction(async (tx) => {
        // Lock the class row so two adds cannot both pass the capacity check.
        const [classRow] = await tx
          .select()
          .from(classes)
          .where(and(eq(classes.id, classId), eq(classes.teacher_id, teacher.id)))
          .for("update");
        if (!classRow) throw notFound("Could not load class information");

        const [student] = await tx.select().from(students).where(eq(students.id, studentId));
        if (!student || student.status !== "active") throw notFound("Student could not be found");

        const [{ value: enrolled }] = await tx
          .select({ value: count() })
          .from(classStudents)
          .where(eq(classStudents.class_id, classId));
        if (enrolled >= classRow.max_students) throw badRequest("Class is full");

        const [row] = await tx
          .insert(classStudents)
          .values({ class_id: classId, student_id: studentId, status: "active" })
          .returning();
        return row;
      });
      return c.json(created, 201);
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict("Student is already in this class");
      throw error;
    }
  })

  .delete("/class-students/:id", async (c) => {
    const teacher = c.get("teacher");
    const classStudentId = idParam(c);

    const [row] = await db
      .select({ id: classStudents.id })
      .from(classStudents)
      .innerJoin(classes, eq(classes.id, classStudents.class_id))
      .where(and(eq(classStudents.id, classStudentId), eq(classes.teacher_id, teacher.id)));
    if (!row) throw notFound("Student could not be removed from class");

    await db.delete(classStudents).where(eq(classStudents.id, classStudentId));
    return c.body(null, 204);
  });
