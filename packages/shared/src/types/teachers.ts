export type TeacherStatus =
  | "active"
  | "inactive"
  | "retired"
  | "suspended";

export interface Teacher {
  id: number;
  created_at: string;

  full_name: string;
  email: string;

  avatar_url: string | null;

  specialization: string | null;
  bio: string | null;

  status: TeacherStatus;

  degree: string | null;
  phone: string | null;

  bank_bin: string | null;
  bank_account_no: string | null;
  bank_account_name: string | null;

  // Computed fields (không lưu DB)
  classes_count?: number;
  students_count?: number;
  assignments_count?: number;
}