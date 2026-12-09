import { z } from "zod";
import {
  ASSIGNMENT_STATUSES,
  ASSIGNMENT_TYPES,
  ATTENDANCE_STATUSES,
  BILLING_TYPES,
  CLASS_STATUSES,
  PAYMENT_METHODS,
  QUESTION_TYPES,
  SCHEDULE_STATUSES,
  USER_ROLES,
} from "./constants";

/** Forms sometimes send numbers as strings; accept both. */
const intFromForm = z.coerce.number().int();
const numberFromForm = z.coerce.number();

/** Checkboxes in FormData arrive as "true"/"false"/"on". */
const boolFromForm = z
  .union([z.boolean(), z.enum(["true", "false", "on", "off"])])
  .transform((value) => value === true || value === "true" || value === "on");

/** Money in whole VND. */
const vnd = intFromForm.min(0).max(1_000_000_000);

/** "" from an empty input means "no value". */
const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value))
  .nullish()
  .transform((value) => value ?? null);

const dateOnly = z.iso.date();
const timeOfDay = z
  .string()
  .regex(/^\d{2}:\d{2}(:\d{2})?$/, "Time must be HH:MM");

/**
 * `<input type="datetime-local">` sends "2026-12-10T10:00" without a zone.
 * Supabase stored those as UTC, and the edit form reads them back as UTC,
 * so a missing zone is treated as UTC to keep the same behaviour.
 */
const dateTime = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date")
  .transform((value) => {
    const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
    return new Date(hasZone ? value : `${value}Z`);
  });

const optionalDateTime = z
  .union([z.literal(""), z.null(), z.undefined(), dateTime])
  .transform((value) => (value instanceof Date ? value : null));

export const roleSchema = z.enum(USER_ROLES);

export const claimRoleSchema = z.object({
  role: roleSchema,
  fullName: z.string().trim().min(1).max(120).optional(),
});

/* ---------- Classes ---------- */

export const classFieldsSchema = z
  .object({
    class_name: z.string().trim().min(1, "Class name is required").max(120),
    description: optionalText,
    max_students: intFromForm.min(1).max(500),
    room: optionalText,
    start_date: dateOnly,
    end_date: dateOnly,
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: "End date must be on or after the start date",
    path: ["end_date"],
  });

/** Billing settings; every field optional so partial updates keep the rest. */
export const classBillingSchema = z.object({
  billing_type: z.enum(BILLING_TYPES).optional(),
  fee_amount: vnd.optional(),
  charge_unexcused_absence: boolFromForm.optional(),
});

export const createClassSchema = classFieldsSchema.and(
  z.object({ status: z.enum(CLASS_STATUSES).default("active") }).and(classBillingSchema),
);

export const updateClassSchema = classFieldsSchema;

export const updateClassStatusSchema = z.object({
  status: z.enum(["inactive", "archived"]),
});

/* ---------- Class students ---------- */

export const addStudentToClassSchema = z.object({
  studentId: intFromForm.positive(),
});

export const joinClassSchema = z.object({
  classCode: z.string().trim().min(1, "Class code is required").max(32),
});

/* ---------- Assignments ---------- */

export const questionSchema = z
  .object({
    id: z.string().min(1).max(64),
    order: intFromForm.min(1),
    type: z.enum(QUESTION_TYPES),
    questionText: z.string().trim().min(1, "Question text is required").max(5000),
    points: numberFromForm.min(0),
    options: z.array(z.string().max(1000)).max(10).optional(),
    correctAnswer: intFromForm.min(0).optional(),
  })
  .refine(
    (q) =>
      q.type === "essay" ||
      (q.options !== undefined &&
        q.options.length >= 2 &&
        q.correctAnswer !== undefined &&
        q.correctAnswer < q.options.length),
    { message: "Multiple choice questions need at least 2 options and a valid correct answer" },
  );

export const assignmentSchema = z
  .object({
    class_id: intFromForm.positive(),
    title: z.string().trim().min(1, "Title is required").max(200),
    description: optionalText,
    type: z.enum(ASSIGNMENT_TYPES),
    total_score: numberFromForm.min(0),
    due_date: optionalDateTime,
    allow_late_submit: z.boolean().default(false),
    published_at: optionalDateTime,
    status: z.enum(ASSIGNMENT_STATUSES).default("draft"),
    questions: z.array(questionSchema).min(1, "Assignment must contain at least one question").max(200),
  })
  .refine(
    (a) => a.questions.reduce((sum, q) => sum + q.points, 0) === a.total_score,
    { message: "Total question points must equal total score", path: ["total_score"] },
  );

export const updateAssignmentStatusSchema = z.object({
  status: z.enum(ASSIGNMENT_STATUSES),
});

/* ---------- Results ---------- */

export const answerSchema = z.object({
  questionId: z.string().min(1).max(64),
  type: z.enum(QUESTION_TYPES),
  selectedOption: intFromForm.min(0).optional(),
  text: z.string().max(20000).optional(),
  score: numberFromForm.optional(),
});

export const submitAssignmentSchema = z.object({
  answers: z.array(answerSchema).max(200),
});

export const gradeResultSchema = z.object({
  score: numberFromForm.min(0),
  feedback: optionalText,
});

/* ---------- Schedules ---------- */

export const createScheduleSchema = z
  .object({
    class_id: intFromForm.positive(),
    title: z.string().trim().min(1, "Title is required").max(200),
    note: optionalText,
    teaching_date: dateOnly,
    start_time: timeOfDay,
    end_time: timeOfDay,
    location: optionalText,
    status: z.enum(SCHEDULE_STATUSES).default("scheduled"),
  })
  .refine((s) => s.end_time > s.start_time, {
    message: "End time must be after start time",
    path: ["end_time"],
  });

export const updateScheduleStatusSchema = z.object({
  status: z.enum(SCHEDULE_STATUSES),
});

/* ---------- Recurring schedules ---------- */

/** Missing, "" or null all mean "no date". */
const optionalDate = z
  .union([z.literal(""), z.null(), dateOnly])
  .optional()
  .transform((value) => (value ? value : null));

const ruleFieldsSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  start_time: timeOfDay,
  end_time: timeOfDay,
  location: optionalText,
  valid_from: dateOnly,
  valid_until: optionalDate,
});

const ruleRefinements = <T extends z.ZodType<z.output<typeof ruleFieldsSchema>>>(schema: T) =>
  schema
    .refine((r) => r.end_time > r.start_time, {
      message: "End time must be after start time",
      path: ["end_time"],
    })
    .refine((r) => !r.valid_until || r.valid_until >= r.valid_from, {
      message: "End date must be on or after the start date",
      path: ["valid_until"],
    });

export const createScheduleRuleSchema = ruleRefinements(
  ruleFieldsSchema.extend({
    class_id: intFromForm.positive(),
    weekdays: z
      .array(intFromForm.min(0).max(6))
      .min(1, "Pick at least one weekday")
      .max(7)
      .transform((days) => [...new Set(days)].sort()),
  }),
);

export const updateScheduleRuleSchema = ruleRefinements(
  ruleFieldsSchema.extend({ weekday: intFromForm.min(0).max(6) }),
);

export const rescheduleSchema = z
  .object({
    teaching_date: dateOnly,
    start_time: timeOfDay,
    end_time: timeOfDay,
    location: optionalText.optional(),
  })
  .refine((s) => s.end_time > s.start_time, {
    message: "End time must be after start time",
    path: ["end_time"],
  });

/* ---------- Attendance ---------- */

export const saveAttendanceSchema = z.object({
  lesson_summary: optionalText,
  records: z
    .array(
      z.object({
        student_id: intFromForm.positive(),
        status: z.enum(ATTENDANCE_STATUSES),
        comment: optionalText,
      }),
    )
    .max(500),
});

/* ---------- Tuition ---------- */

const period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Period must be YYYY-MM");
export const periodSchema = period;

export const updateStudentFeeSchema = z.object({
  fee_override: z.union([z.null(), vnd]),
});

export const generateInvoicesSchema = z.object({
  class_id: intFromForm.positive(),
  period,
  due_date: optionalDate,
});

export const updateInvoiceSchema = z.object({
  discount: vnd.optional(),
  note: optionalText.optional(),
  due_date: z
    .union([z.literal(""), z.null(), dateOnly])
    .transform((value) => (value ? value : null))
    .optional(),
});

export const recordPaymentSchema = z.object({
  amount: vnd.min(1, "Amount must be greater than 0"),
  method: z.enum(PAYMENT_METHODS),
  paid_at: optionalDateTime.optional(),
  note: optionalText,
});

/* ---------- Profiles ---------- */

const optionalUrl = z
  .union([z.literal(""), z.null(), z.undefined(), z.url().max(2000)])
  .transform((value) => (value ? value : null));

export const updateTeacherProfileSchema = z.object({
  full_name: z.string().trim().min(1).max(120).optional(),
  avatar_url: optionalUrl.optional(),
  bio: optionalText.optional(),
  phone: optionalText.optional(),
  degree: optionalText.optional(),
  specialization: optionalText.optional(),
  bank_bin: z
    .union([z.literal(""), z.null(), z.string().regex(/^\d{6}$/, "Invalid bank")])
    .transform((value) => (value ? value : null))
    .optional(),
  bank_account_no: z
    .union([z.literal(""), z.null(), z.string().trim().regex(/^[0-9A-Za-z]{4,30}$/, "Invalid account number")])
    .transform((value) => (value ? value : null))
    .optional(),
  bank_account_name: optionalText.optional(),
});

export const updateStudentProfileSchema = z.object({
  full_name: z.string().trim().min(1).max(120),
  avatar_url: optionalUrl,
  date_of_birth: z
    .union([z.literal(""), z.null(), z.undefined(), dateOnly])
    .transform((value) => (value ? value : null)),
});
