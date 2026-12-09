import { and, asc, desc, eq, inArray, like, ne, sum } from "drizzle-orm";
import { z } from "zod";
import { Hono } from "hono";
import { INVOICE_STATUSES } from "@classora/shared/constants";
import {
  classBillingSchema,
  generateInvoicesSchema,
  periodSchema,
  recordPaymentSchema,
  updateInvoiceSchema,
  updateStudentFeeSchema,
} from "@classora/shared/schemas";
import type { InvoicePreviewLine, RevenueMonth } from "@classora/shared/types/billing";
import { db, type Tx } from "../../db";
import {
  attendance,
  calendars,
  classStudents,
  classes,
  invoices,
  payments,
  students,
  type InvoiceRow,
} from "../../db/schema";
import { computeInvoiceLine, invoiceStatusFor } from "../../lib/billing";
import { badRequest, conflict, idParam, notFound, parse, parseJson } from "../../lib/http";
import { periodRange } from "../../lib/schedules";
import type { AppEnv } from "../../types";
import { getOwnedClass } from "./classes";
import { billableSessionsQuery } from "./schedules";

export const invoiceColumns = {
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
};

/** Amount before discount, rebuilt from what the invoice stores. */
function grossOf(invoice: Pick<InvoiceRow, "billing_type" | "sessions_count" | "unit_price">) {
  return invoice.billing_type === "per_session"
    ? invoice.sessions_count * invoice.unit_price
    : invoice.unit_price;
}

/**
 * What each student of the class owes for the period. Only active students,
 * plus anyone who attended a session that month.
 */
async function previewInvoices(
  tx: Tx | typeof db,
  teacherId: number,
  classId: number,
  period: string,
): Promise<InvoicePreviewLine[]> {
  const classRow = await getOwnedClass(teacherId, classId, tx);
  const { from, to } = periodRange(period);

  const sessionIds = (
    await tx
      .select({ id: calendars.id })
      .from(calendars)
      .where(billableSessionsQuery(classId, from, to))
  ).map((s) => s.id);

  const [roster, marks, existing] = await Promise.all([
    tx
      .select({
        student_id: students.id,
        full_name: students.full_name,
        email: students.email,
        status: classStudents.status,
        fee_override: classStudents.fee_override,
      })
      .from(classStudents)
      .innerJoin(students, eq(students.id, classStudents.student_id))
      .where(eq(classStudents.class_id, classId))
      .orderBy(asc(students.full_name)),
    sessionIds.length
      ? tx
          .select({ student_id: attendance.student_id, status: attendance.status })
          .from(attendance)
          .where(inArray(attendance.calendar_id, sessionIds))
      : Promise.resolve([]),
    tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.class_id, classId), eq(invoices.period, period))),
  ]);

  const marksByStudent = new Map<number, (typeof marks)[number]["status"][]>();
  for (const mark of marks) {
    const list = marksByStudent.get(mark.student_id) ?? [];
    list.push(mark.status);
    marksByStudent.set(mark.student_id, list);
  }
  const existingByStudent = new Map(existing.map((inv) => [inv.student_id, inv]));

  return roster
    .filter((r) => r.status === "active" || marksByStudent.has(r.student_id))
    .map((r) => {
      const found = existingByStudent.get(r.student_id) ?? null;
      const line = computeInvoiceLine({
        billingType: classRow.billing_type,
        classFee: classRow.fee_amount,
        feeOverride: r.fee_override,
        attendances: marksByStudent.get(r.student_id) ?? [],
        chargeUnexcused: classRow.charge_unexcused_absence,
        discount: found?.discount ?? 0,
      });
      return {
        student_id: r.student_id,
        student_name: r.full_name,
        student_email: r.email,
        billing_type: classRow.billing_type,
        sessions_count: line.sessions_count,
        unit_price: line.unit_price,
        amount: line.amount,
        existing_invoice_id: found?.id ?? null,
        existing_status: found?.status ?? null,
        will_update: !found || found.status === "unpaid",
      };
    });
}

/** Lock an invoice row of this teacher for the rest of the transaction. */
async function lockInvoice(tx: Tx, teacherId: number, invoiceId: number) {
  const [invoice] = await tx
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, invoiceId), eq(invoices.teacher_id, teacherId)))
    .for("update");
  if (!invoice) throw notFound("Invoice could not be found");
  return invoice;
}

async function loadInvoice(teacherId: number, invoiceId: number) {
  const [invoice] = await db
    .select(invoiceColumns)
    .from(invoices)
    .innerJoin(classes, eq(classes.id, invoices.class_id))
    .innerJoin(students, eq(students.id, invoices.student_id))
    .where(and(eq(invoices.id, invoiceId), eq(invoices.teacher_id, teacherId)));
  if (!invoice) throw notFound("Invoice could not be found");
  const paymentRows = await db
    .select()
    .from(payments)
    .where(eq(payments.invoice_id, invoiceId))
    .orderBy(desc(payments.paid_at));
  return { ...invoice, payments: paymentRows };
}

/** Recompute paid_amount and status from the payments table. */
async function syncPaid(tx: Tx, invoice: InvoiceRow) {
  const [{ total }] = await tx
    .select({ total: sum(payments.amount).mapWith(Number) })
    .from(payments)
    .where(eq(payments.invoice_id, invoice.id));
  const paid = total ?? 0;
  await tx
    .update(invoices)
    .set({ paid_amount: paid, status: invoiceStatusFor(invoice.amount, paid) })
    .where(eq(invoices.id, invoice.id));
}

export const teacherBillingRoutes = new Hono<AppEnv>()
  /* ---------- Fee settings ---------- */

  .patch("/classes/:id/billing", async (c) => {
    const teacher = c.get("teacher");
    const classId = idParam(c);
    const data = await parseJson(c, classBillingSchema);
    await getOwnedClass(teacher.id, classId);
    if (!Object.keys(data).length) throw badRequest("Nothing to update");

    const [updated] = await db
      .update(classes)
      .set(data)
      .where(and(eq(classes.id, classId), eq(classes.teacher_id, teacher.id)))
      .returning();
    return c.json(updated);
  })

  .patch("/classes/:classId/students/:studentId/fee", async (c) => {
    const teacher = c.get("teacher");
    const classId = idParam(c, "classId");
    const studentId = idParam(c, "studentId");
    const { fee_override } = await parseJson(c, updateStudentFeeSchema);
    await getOwnedClass(teacher.id, classId);

    const [updated] = await db
      .update(classStudents)
      .set({ fee_override })
      .where(and(eq(classStudents.class_id, classId), eq(classStudents.student_id, studentId)))
      .returning();
    if (!updated) throw notFound("Student is not in this class");
    return c.json(updated);
  })

  /* ---------- Invoices ---------- */

  .get("/invoices/preview", async (c) => {
    const teacher = c.get("teacher");
    const classId = parse(z.coerce.number().int().positive(), c.req.query("class_id"));
    const period = parse(periodSchema, c.req.query("period"));
    return c.json(await previewInvoices(db, teacher.id, classId, period));
  })

  /** Create missing invoices and refresh unpaid ones. Others are never touched. */
  .post("/invoices/generate", async (c) => {
    const teacher = c.get("teacher");
    const { class_id, period, due_date } = await parseJson(c, generateInvoicesSchema);

    const summary = await db.transaction(async (tx) => {
      // Serialize generation per class so double clicks cannot race.
      await tx
        .select({ id: classes.id })
        .from(classes)
        .where(and(eq(classes.id, class_id), eq(classes.teacher_id, teacher.id)))
        .for("update");

      const lines = await previewInvoices(tx, teacher.id, class_id, period);
      const counts = { created: 0, updated: 0, removed: 0, skipped: 0 };

      for (const line of lines) {
        if (!line.will_update) {
          counts.skipped++;
          continue;
        }
        const values = {
          sessions_count: line.sessions_count,
          unit_price: line.unit_price,
          amount: line.amount,
          billing_type: line.billing_type,
          status: "unpaid" as const,
          ...(due_date ? { due_date } : {}),
        };

        if (line.existing_invoice_id) {
          if (line.amount === 0) {
            // Unpaid and nothing owed any more: drop it.
            await tx.delete(invoices).where(eq(invoices.id, line.existing_invoice_id));
            counts.removed++;
          } else {
            await tx.update(invoices).set(values).where(eq(invoices.id, line.existing_invoice_id));
            counts.updated++;
          }
        } else if (line.amount > 0) {
          await tx.insert(invoices).values({
            ...values,
            teacher_id: teacher.id,
            class_id,
            student_id: line.student_id,
            period,
          });
          counts.created++;
        }
      }
      return counts;
    });

    return c.json(summary);
  })

  .get("/invoices", async (c) => {
    const teacher = c.get("teacher");
    const period = c.req.query("period");
    const status = c.req.query("status");
    const classId = c.req.query("class_id");

    const rows = await db
      .select(invoiceColumns)
      .from(invoices)
      .innerJoin(classes, eq(classes.id, invoices.class_id))
      .innerJoin(students, eq(students.id, invoices.student_id))
      .where(
        and(
          eq(invoices.teacher_id, teacher.id),
          period ? eq(invoices.period, parse(periodSchema, period)) : undefined,
          status ? eq(invoices.status, parse(z.enum(INVOICE_STATUSES), status)) : undefined,
          classId
            ? eq(invoices.class_id, parse(z.coerce.number().int().positive(), classId))
            : undefined,
        ),
      )
      .orderBy(desc(invoices.period), asc(classes.class_name), asc(students.full_name));
    return c.json(rows);
  })

  .get("/invoices/:id", async (c) => {
    return c.json(await loadInvoice(c.get("teacher").id, idParam(c)));
  })

  .patch("/invoices/:id", async (c) => {
    const teacher = c.get("teacher");
    const invoiceId = idParam(c);
    const data = await parseJson(c, updateInvoiceSchema);

    await db.transaction(async (tx) => {
      const invoice = await lockInvoice(tx, teacher.id, invoiceId);
      if (invoice.status === "void") throw conflict("This invoice has been voided");

      const discount = data.discount ?? invoice.discount;
      const amount = Math.max(0, grossOf(invoice) - discount);
      if (amount < invoice.paid_amount) {
        throw badRequest("Discount would make the invoice lower than what was already paid");
      }
      await tx
        .update(invoices)
        .set({
          discount,
          amount,
          status: invoiceStatusFor(amount, invoice.paid_amount),
          ...(data.note !== undefined ? { note: data.note } : {}),
          ...(data.due_date !== undefined ? { due_date: data.due_date } : {}),
        })
        .where(eq(invoices.id, invoice.id));
    });

    return c.json(await loadInvoice(teacher.id, invoiceId));
  })

  .post("/invoices/:id/void", async (c) => {
    const teacher = c.get("teacher");
    const invoiceId = idParam(c);
    await db.transaction(async (tx) => {
      const invoice = await lockInvoice(tx, teacher.id, invoiceId);
      if (invoice.paid_amount > 0) {
        throw conflict("Remove the payments before voiding this invoice");
      }
      await tx.update(invoices).set({ status: "void" }).where(eq(invoices.id, invoice.id));
    });
    return c.json(await loadInvoice(teacher.id, invoiceId));
  })

  .post("/invoices/:id/payments", async (c) => {
    const teacher = c.get("teacher");
    const invoiceId = idParam(c);
    const data = await parseJson(c, recordPaymentSchema);

    await db.transaction(async (tx) => {
      const invoice = await lockInvoice(tx, teacher.id, invoiceId);
      if (invoice.status === "void") throw conflict("This invoice has been voided");
      const remaining = invoice.amount - invoice.paid_amount;
      if (remaining <= 0) throw conflict("This invoice is already paid");
      if (data.amount > remaining) {
        throw badRequest(`Amount is more than the remaining ${remaining}`);
      }
      await tx.insert(payments).values({
        invoice_id: invoice.id,
        amount: data.amount,
        method: data.method,
        note: data.note,
        ...(data.paid_at ? { paid_at: data.paid_at } : {}),
      });
      await syncPaid(tx, invoice);
    });

    return c.json(await loadInvoice(teacher.id, invoiceId), 201);
  })

  .delete("/payments/:id", async (c) => {
    const teacher = c.get("teacher");
    const paymentId = idParam(c);

    await db.transaction(async (tx) => {
      const [row] = await tx
        .select({ invoice_id: payments.invoice_id })
        .from(payments)
        .innerJoin(invoices, eq(invoices.id, payments.invoice_id))
        .where(and(eq(payments.id, paymentId), eq(invoices.teacher_id, teacher.id)));
      if (!row) throw notFound("Payment could not be found");

      const invoice = await lockInvoice(tx, teacher.id, row.invoice_id);
      await tx.delete(payments).where(eq(payments.id, paymentId));
      await syncPaid(tx, invoice);
    });
    return c.body(null, 204);
  })

  /** Billed vs collected per invoice month. */
  .get("/revenue", async (c) => {
    const teacher = c.get("teacher");
    const year = parse(
      z.coerce.number().int().min(2000).max(2100),
      c.req.query("year") ?? new Date().getFullYear(),
    );

    const rows = await db
      .select({
        period: invoices.period,
        billed: sum(invoices.amount).mapWith(Number),
        collected: sum(invoices.paid_amount).mapWith(Number),
      })
      .from(invoices)
      .where(
        and(
          eq(invoices.teacher_id, teacher.id),
          ne(invoices.status, "void"),
          like(invoices.period, `${year}-%`),
        ),
      )
      .groupBy(invoices.period)
      .orderBy(asc(invoices.period));

    return c.json(
      rows.map((r) => ({ period: r.period, billed: r.billed ?? 0, collected: r.collected ?? 0 })) satisfies RevenueMonth[],
    );
  });
