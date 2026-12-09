import { and, asc, eq, gte, lte, ne, notExists, sql } from "drizzle-orm";
import { z } from "zod";
import { Hono } from "hono";
import {
  createScheduleRuleSchema,
  createScheduleSchema,
  rescheduleSchema,
  updateScheduleRuleSchema,
  updateScheduleStatusSchema,
} from "@classora/shared/schemas";
import { db, type Tx } from "../../db";
import {
  attendance,
  calendars,
  classes,
  scheduleRules,
  type ClassRow,
  type ScheduleRuleRow,
} from "../../db/schema";
import { todayIso } from "../../lib/dates";
import { conflict, idParam, notFound, parse, parseJson } from "../../lib/http";
import { expandRule } from "../../lib/schedules";
import type { AppEnv } from "../../types";
import { getOwnedClass } from "./classes";

export const scheduleColumns = {
  id: calendars.id,
  created_at: calendars.created_at,
  teacher_id: calendars.teacher_id,
  class_id: calendars.class_id,
  title: calendars.title,
  note: calendars.note,
  teaching_date: calendars.teaching_date,
  start_time: calendars.start_time,
  end_time: calendars.end_time,
  location: calendars.location,
  status: calendars.status,
  rule_id: calendars.rule_id,
  rescheduled_from_id: calendars.rescheduled_from_id,
  lesson_summary: calendars.lesson_summary,
  classes: { id: classes.id, class_code: classes.class_code, class_name: classes.class_name },
};

const isoDay = z.iso.date();

/** Insert the rule's sessions; existing (rule, date) pairs are left alone. */
async function generateSessions(
  tx: Tx,
  rule: ScheduleRuleRow,
  classRow: Pick<ClassRow, "end_date">,
  notBefore?: string,
) {
  const days = expandRule(rule, classRow.end_date, notBefore);
  if (!days.length) return 0;
  const inserted = await tx
    .insert(calendars)
    .values(
      days.map((teaching_date) => ({
        teacher_id: rule.teacher_id,
        class_id: rule.class_id,
        rule_id: rule.id,
        title: rule.title,
        location: rule.location,
        start_time: rule.start_time,
        end_time: rule.end_time,
        teaching_date,
      })),
    )
    .onConflictDoNothing()
    .returning({ id: calendars.id });
  return inserted.length;
}

/** Future sessions of a rule that nobody has touched yet: safe to drop. */
async function deleteUntouchedFutureSessions(tx: Tx, ruleId: number) {
  await tx
    .delete(calendars)
    .where(
      and(
        eq(calendars.rule_id, ruleId),
        gte(calendars.teaching_date, todayIso()),
        eq(calendars.status, "scheduled"),
        notExists(
          tx
            .select({ one: sql`1` })
            .from(attendance)
            .where(eq(attendance.calendar_id, calendars.id)),
        ),
      ),
    );
}

async function getOwnedRule(tx: Tx | typeof db, teacherId: number, ruleId: number) {
  const [rule] = await tx
    .select()
    .from(scheduleRules)
    .where(and(eq(scheduleRules.id, ruleId), eq(scheduleRules.teacher_id, teacherId)));
  if (!rule) throw notFound("Recurring schedule could not be found");
  return rule;
}

export const teacherScheduleRoutes = new Hono<AppEnv>()
  /* ---------- Single sessions (unchanged API, plus a date range filter) ---------- */

  .get("/schedules", async (c) => {
    const teacher = c.get("teacher");
    const date = c.req.query("date");
    const from = c.req.query("from");
    const to = c.req.query("to");
    const day = date ? parse(isoDay, date) : undefined;
    const fromDay = from ? parse(isoDay, from) : undefined;
    const toDay = to ? parse(isoDay, to) : undefined;

    const rows = await db
      .select(scheduleColumns)
      .from(calendars)
      .innerJoin(classes, eq(classes.id, calendars.class_id))
      .where(
        and(
          eq(calendars.teacher_id, teacher.id),
          day ? eq(calendars.teaching_date, day) : undefined,
          fromDay ? gte(calendars.teaching_date, fromDay) : undefined,
          toDay ? lte(calendars.teaching_date, toDay) : undefined,
        ),
      )
      .orderBy(asc(calendars.teaching_date), asc(calendars.start_time));
    return c.json(rows);
  })

  .post("/schedules", async (c) => {
    const teacher = c.get("teacher");
    const data = await parseJson(c, createScheduleSchema);
    await getOwnedClass(teacher.id, data.class_id);

    const [created] = await db
      .insert(calendars)
      .values({ ...data, teacher_id: teacher.id })
      .returning();
    return c.json(created, 201);
  })

  .delete("/schedules/:id", async (c) => {
    const teacher = c.get("teacher");
    const deleted = await db
      .delete(calendars)
      .where(and(eq(calendars.id, idParam(c)), eq(calendars.teacher_id, teacher.id)))
      .returning({ id: calendars.id });
    if (!deleted.length) throw notFound("Schedule could not be deleted");
    return c.body(null, 204);
  })

  .patch("/schedules/:id/status", async (c) => {
    const teacher = c.get("teacher");
    const { status } = await parseJson(c, updateScheduleStatusSchema);
    const [updated] = await db
      .update(calendars)
      .set({ status })
      .where(and(eq(calendars.id, idParam(c)), eq(calendars.teacher_id, teacher.id)))
      .returning();
    if (!updated) throw notFound("Schedule could not be found");
    return c.json(updated);
  })

  /** Cancel a session and create its make-up session in one step. */
  .post("/schedules/:id/reschedule", async (c) => {
    const teacher = c.get("teacher");
    const sessionId = idParam(c);
    const data = await parseJson(c, rescheduleSchema);

    const created = await db.transaction(async (tx) => {
      const [session] = await tx
        .select()
        .from(calendars)
        .where(and(eq(calendars.id, sessionId), eq(calendars.teacher_id, teacher.id)))
        .for("update");
      if (!session) throw notFound("Schedule could not be found");
      if (session.status !== "scheduled") {
        throw conflict("Only upcoming sessions can be rescheduled");
      }

      await tx.update(calendars).set({ status: "cancelled" }).where(eq(calendars.id, session.id));
      const [row] = await tx
        .insert(calendars)
        .values({
          teacher_id: teacher.id,
          class_id: session.class_id,
          title: session.title,
          note: session.note,
          location: data.location === undefined ? session.location : data.location,
          teaching_date: data.teaching_date,
          start_time: data.start_time,
          end_time: data.end_time,
          rescheduled_from_id: session.id,
        })
        .returning();
      return row;
    });
    return c.json(created, 201);
  })

  /* ---------- Recurring schedules ---------- */

  .get("/classes/:id/schedule-rules", async (c) => {
    const teacher = c.get("teacher");
    const classId = idParam(c);
    await getOwnedClass(teacher.id, classId);
    const rows = await db
      .select()
      .from(scheduleRules)
      .where(eq(scheduleRules.class_id, classId))
      .orderBy(asc(scheduleRules.weekday), asc(scheduleRules.start_time));
    return c.json(rows);
  })

  /** One rule per weekday; sessions are generated right away. */
  .post("/schedule-rules", async (c) => {
    const teacher = c.get("teacher");
    const { weekdays, class_id, ...fields } = await parseJson(c, createScheduleRuleSchema);
    const classRow = await getOwnedClass(teacher.id, class_id);

    const result = await db.transaction(async (tx) => {
      const rules = await tx
        .insert(scheduleRules)
        .values(weekdays.map((weekday) => ({ ...fields, weekday, class_id, teacher_id: teacher.id })))
        .returning();
      let sessions = 0;
      for (const rule of rules) sessions += await generateSessions(tx, rule, classRow);
      return { rules, sessions_created: sessions };
    });
    return c.json(result, 201);
  })

  /** Changes apply from today on; past and already-marked sessions stay. */
  .patch("/schedule-rules/:id", async (c) => {
    const teacher = c.get("teacher");
    const ruleId = idParam(c);
    const data = await parseJson(c, updateScheduleRuleSchema);

    const result = await db.transaction(async (tx) => {
      const rule = await getOwnedRule(tx, teacher.id, ruleId);
      const classRow = await getOwnedClass(teacher.id, rule.class_id, tx);

      await deleteUntouchedFutureSessions(tx, rule.id);
      const [updated] = await tx
        .update(scheduleRules)
        .set(data)
        .where(eq(scheduleRules.id, rule.id))
        .returning();
      const sessions = await generateSessions(tx, updated!, classRow, todayIso());
      return { rule: updated, sessions_created: sessions };
    });
    return c.json(result);
  })

  .delete("/schedule-rules/:id", async (c) => {
    const teacher = c.get("teacher");
    const ruleId = idParam(c);

    await db.transaction(async (tx) => {
      const rule = await getOwnedRule(tx, teacher.id, ruleId);
      await deleteUntouchedFutureSessions(tx, rule.id);
      // Remaining sessions keep their history; rule_id becomes null.
      await tx.delete(scheduleRules).where(eq(scheduleRules.id, rule.id));
    });
    return c.body(null, 204);
  });

/** Sessions of a class inside [from, to], cancelled ones excluded. */
export function billableSessionsQuery(classId: number, from: string, to: string) {
  return and(
    eq(calendars.class_id, classId),
    gte(calendars.teaching_date, from),
    lte(calendars.teaching_date, to),
    ne(calendars.status, "cancelled"),
  );
}
