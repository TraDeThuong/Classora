import {
  type AnyPgColumn,
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  smallint,
  text,
  time,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import {
  ASSIGNMENT_STATUSES,
  ASSIGNMENT_TYPES,
  ATTENDANCE_STATUSES,
  BILLING_TYPES,
  CLASS_STATUSES,
  INVOICE_STATUSES,
  PAYMENT_METHODS,
  RESULT_STATUSES,
  SCHEDULE_STATUSES,
  STUDENT_STATUSES,
  TEACHER_STATUSES,
} from "@classora/shared/constants";
import type { AssignmentQuestion } from "@classora/shared/types/assignments";
import type { ResultAnswer } from "@classora/shared/types/results";

const timestamptz = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" });

const createdAt = () => timestamptz("created_at").notNull().defaultNow();

/* ======================================================================
 * Better Auth tables. Keys are camelCase because the adapter expects them.
 * ==================================================================== */

export const authUsers = pgTable("auth_users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  /** "teacher" | "student" | null (not chosen yet). One account, one role. */
  role: text("role"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

export const authSessions = pgTable(
  "auth_sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamptz("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
  },
  (table) => [index("auth_sessions_user_id_idx").on(table.userId)],
);

export const authAccounts = pgTable(
  "auth_accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamptz("access_token_expires_at"),
    refreshTokenExpiresAt: timestamptz("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (table) => [index("auth_accounts_user_id_idx").on(table.userId)],
);

export const authVerifications = pgTable(
  "auth_verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamptz("expires_at").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (table) => [index("auth_verifications_identifier_idx").on(table.identifier)],
);

/* ======================================================================
 * App tables. Keys are snake_case so rows match the frontend types as-is.
 * ==================================================================== */

export const teacherStatus = pgEnum("teacher_status", TEACHER_STATUSES);
export const studentStatus = pgEnum("student_status", STUDENT_STATUSES);
export const classStatus = pgEnum("class_status", CLASS_STATUSES);
export const assignmentType = pgEnum("assignment_type", ASSIGNMENT_TYPES);
export const assignmentStatus = pgEnum("assignment_status", ASSIGNMENT_STATUSES);
export const resultStatus = pgEnum("result_status", RESULT_STATUSES);
export const scheduleStatus = pgEnum("schedule_status", SCHEDULE_STATUSES);
export const billingType = pgEnum("billing_type", BILLING_TYPES);
export const attendanceStatus = pgEnum("attendance_status", ATTENDANCE_STATUSES);
export const invoiceStatus = pgEnum("invoice_status", INVOICE_STATUSES);
export const paymentMethod = pgEnum("payment_method", PAYMENT_METHODS);

export const teachers = pgTable("teachers", {
  id: serial("id").primaryKey(),
  created_at: createdAt(),
  user_id: text("user_id")
    .notNull()
    .unique()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  full_name: text("full_name").notNull(),
  email: text("email").notNull(),
  avatar_url: text("avatar_url"),
  bio: text("bio"),
  phone: text("phone"),
  degree: text("degree"),
  specialization: text("specialization"),
  status: teacherStatus("status").notNull().default("active"),
  /** Where students transfer tuition (VietQR). */
  bank_bin: text("bank_bin"),
  bank_account_no: text("bank_account_no"),
  bank_account_name: text("bank_account_name"),
});

export const students = pgTable(
  "students",
  {
    id: serial("id").primaryKey(),
    created_at: createdAt(),
    user_id: text("user_id")
      .notNull()
      .unique()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    full_name: text("full_name").notNull(),
    email: text("email").notNull(),
    avatar_url: text("avatar_url"),
    date_of_birth: date("date_of_birth", { mode: "string" }),
    status: studentStatus("status").notNull().default("active"),
  },
  (table) => [index("students_email_idx").on(table.email)],
);

export const classes = pgTable(
  "classes",
  {
    id: serial("id").primaryKey(),
    created_at: createdAt(),
    teacher_id: integer("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    class_name: text("class_name").notNull(),
    class_code: text("class_code").notNull().unique(),
    description: text("description"),
    max_students: integer("max_students").notNull(),
    room: text("room"),
    thumbnail: text("thumbnail"),
    start_date: date("start_date", { mode: "string" }).notNull(),
    end_date: date("end_date", { mode: "string" }).notNull(),
    status: classStatus("status").notNull().default("active"),
    billing_type: billingType("billing_type").notNull().default("per_session"),
    /** VND per session or per month, depending on billing_type. */
    fee_amount: integer("fee_amount").notNull().default(0),
    charge_unexcused_absence: boolean("charge_unexcused_absence").notNull().default(false),
  },
  (table) => [index("classes_teacher_id_idx").on(table.teacher_id)],
);

export const classStudents = pgTable(
  "class_students",
  {
    id: serial("id").primaryKey(),
    created_at: createdAt(),
    class_id: integer("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    student_id: integer("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    status: studentStatus("status").notNull().default("active"),
    /** Per-student fee replacing the class fee (discounts, siblings…). */
    fee_override: integer("fee_override"),
  },
  (table) => [
    unique("class_students_class_student_unique").on(table.class_id, table.student_id),
    index("class_students_student_id_idx").on(table.student_id),
  ],
);

export const assignments = pgTable(
  "assignments",
  {
    id: serial("id").primaryKey(),
    created_at: createdAt(),
    class_id: integer("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    teacher_id: integer("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    type: assignmentType("type").notNull(),
    total_score: doublePrecision("total_score").notNull(),
    due_date: timestamptz("due_date"),
    allow_late_submit: boolean("allow_late_submit").notNull().default(false),
    published_at: timestamptz("published_at"),
    status: assignmentStatus("status").notNull().default("draft"),
    questions: jsonb("questions").$type<AssignmentQuestion[]>().notNull().default([]),
  },
  (table) => [
    index("assignments_class_id_idx").on(table.class_id),
    index("assignments_teacher_id_idx").on(table.teacher_id),
  ],
);

export const results = pgTable(
  "results",
  {
    id: serial("id").primaryKey(),
    created_at: createdAt(),
    assignment_id: integer("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    student_id: integer("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    score: doublePrecision("score"),
    feedback: text("feedback"),
    submitted_at: timestamptz("submitted_at"),
    status: resultStatus("status").notNull().default("pending"),
    answers: jsonb("answers").$type<ResultAnswer[]>().notNull().default([]),
  },
  (table) => [
    unique("results_assignment_student_unique").on(table.assignment_id, table.student_id),
    index("results_student_id_idx").on(table.student_id),
  ],
);

export const scheduleRules = pgTable(
  "schedule_rules",
  {
    id: serial("id").primaryKey(),
    created_at: createdAt(),
    teacher_id: integer("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    class_id: integer("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    /** 0 = Sunday … 6 = Saturday */
    weekday: smallint("weekday").notNull(),
    title: text("title").notNull(),
    start_time: time("start_time").notNull(),
    end_time: time("end_time").notNull(),
    location: text("location"),
    valid_from: date("valid_from", { mode: "string" }).notNull(),
    /** null = until the class end date */
    valid_until: date("valid_until", { mode: "string" }),
  },
  (table) => [index("schedule_rules_class_id_idx").on(table.class_id)],
);

export const calendars = pgTable(
  "calendars",
  {
    id: serial("id").primaryKey(),
    created_at: createdAt(),
    teacher_id: integer("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    class_id: integer("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    note: text("note"),
    teaching_date: date("teaching_date", { mode: "string" }).notNull(),
    start_time: time("start_time").notNull(),
    end_time: time("end_time").notNull(),
    location: text("location"),
    status: scheduleStatus("status").notNull().default("scheduled"),
    rule_id: integer("rule_id").references(() => scheduleRules.id, { onDelete: "set null" }),
    rescheduled_from_id: integer("rescheduled_from_id").references(
      (): AnyPgColumn => calendars.id,
      { onDelete: "set null" },
    ),
    /** What was taught, written when taking attendance. */
    lesson_summary: text("lesson_summary"),
  },
  (table) => [
    index("calendars_teacher_date_idx").on(table.teacher_id, table.teaching_date),
    index("calendars_class_id_idx").on(table.class_id),
    // Regenerating a rule never creates the same session twice.
    unique("calendars_rule_date_unique").on(table.rule_id, table.teaching_date),
  ],
);

export const attendance = pgTable(
  "attendance",
  {
    id: serial("id").primaryKey(),
    created_at: createdAt(),
    updated_at: timestamptz("updated_at").notNull().defaultNow(),
    calendar_id: integer("calendar_id")
      .notNull()
      .references(() => calendars.id, { onDelete: "cascade" }),
    student_id: integer("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    status: attendanceStatus("status").notNull(),
    comment: text("comment"),
  },
  (table) => [
    unique("attendance_calendar_student_unique").on(table.calendar_id, table.student_id),
    index("attendance_student_id_idx").on(table.student_id),
  ],
);

export const invoices = pgTable(
  "invoices",
  {
    id: serial("id").primaryKey(),
    created_at: createdAt(),
    teacher_id: integer("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    class_id: integer("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    student_id: integer("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    /** YYYY-MM */
    period: text("period").notNull(),
    billing_type: billingType("billing_type").notNull(),
    sessions_count: integer("sessions_count").notNull().default(0),
    unit_price: integer("unit_price").notNull().default(0),
    discount: integer("discount").notNull().default(0),
    amount: integer("amount").notNull(),
    paid_amount: integer("paid_amount").notNull().default(0),
    status: invoiceStatus("status").notNull().default("unpaid"),
    due_date: date("due_date", { mode: "string" }),
    note: text("note"),
  },
  (table) => [
    unique("invoices_class_student_period_unique").on(
      table.class_id,
      table.student_id,
      table.period,
    ),
    index("invoices_teacher_period_idx").on(table.teacher_id, table.period),
    index("invoices_student_id_idx").on(table.student_id),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    created_at: createdAt(),
    invoice_id: integer("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    method: paymentMethod("method").notNull(),
    paid_at: timestamptz("paid_at").notNull().defaultNow(),
    note: text("note"),
  },
  (table) => [index("payments_invoice_id_idx").on(table.invoice_id)],
);

export type TeacherRow = typeof teachers.$inferSelect;
export type StudentRow = typeof students.$inferSelect;
export type ClassRow = typeof classes.$inferSelect;
export type AssignmentRow = typeof assignments.$inferSelect;
export type ResultRow = typeof results.$inferSelect;
export type ScheduleRuleRow = typeof scheduleRules.$inferSelect;
export type CalendarRow = typeof calendars.$inferSelect;
export type InvoiceRow = typeof invoices.$inferSelect;
