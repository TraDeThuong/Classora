export const USER_ROLES = ["teacher", "student"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const TEACHER_STATUSES = ["active", "inactive", "retired", "suspended"] as const;
export const STUDENT_STATUSES = ["active", "inactive", "graduated", "banned"] as const;
export const CLASS_STATUSES = ["active", "inactive", "completed", "archived"] as const;
export const ASSIGNMENT_TYPES = ["mcq", "essay", "mixed"] as const;
export const ASSIGNMENT_STATUSES = ["draft", "published", "archived"] as const;
export const QUESTION_TYPES = ["mcq", "essay"] as const;
export const RESULT_STATUSES = ["pending", "late", "missing", "graded"] as const;
export const SCHEDULE_STATUSES = ["scheduled", "completed", "cancelled"] as const;

/* ---------- Tutor features: attendance and tuition ---------- */

export const BILLING_TYPES = ["per_session", "monthly"] as const;
export type BillingType = (typeof BILLING_TYPES)[number];

export const ATTENDANCE_STATUSES = ["present", "late", "excused", "absent"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const INVOICE_STATUSES = ["unpaid", "partial", "paid", "void"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_METHODS = ["cash", "transfer"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Common Vietnamese banks and their NAPAS BIN, used to build VietQR codes. */
export const VN_BANKS = [
  { bin: "970436", code: "VCB", name: "Vietcombank" },
  { bin: "970407", code: "TCB", name: "Techcombank" },
  { bin: "970422", code: "MB", name: "MB Bank" },
  { bin: "970416", code: "ACB", name: "ACB" },
  { bin: "970418", code: "BIDV", name: "BIDV" },
  { bin: "970415", code: "VTB", name: "VietinBank" },
  { bin: "970432", code: "VPB", name: "VPBank" },
  { bin: "970423", code: "TPB", name: "TPBank" },
  { bin: "970403", code: "STB", name: "Sacombank" },
  { bin: "970405", code: "AGR", name: "Agribank" },
] as const;

/** Error messages the frontend matches on, so keep them in one place. */
export const ERRORS = {
  teacherInStudentPortal: "Teacher accounts cannot log in to the student portal",
  studentInTeacherPortal: "This account is not registered as a teacher",
} as const;
