import type { AttendanceStatus } from "../constants";


export type ScheduleStatus = "scheduled" | "completed" | "cancelled";

export interface Schedule {
  id: number;
  title: string;
  note?: string | null;
  teaching_date: string;
  start_time: string;
  end_time: string;
  location?: string | null;
  status?: ScheduleStatus | null;
  rule_id?: number | null;
  rescheduled_from_id?: number | null;
  lesson_summary?: string | null;

  classes?: {
    id: number;
    class_code: string;
    class_name: string;
  } | null;
}

export interface StudentSchedule {
  id: number;
  class_id: number;
  class_name: string;
  class_code: string;
  teacher_name: string | null;
  title: string;
  note: string | null;
  teaching_date: string;
  start_time: string;
  end_time: string;
  location: string | null;
  status: ScheduleStatus;
  lesson_summary: string | null;
  attendance_status: AttendanceStatus | null;
  attendance_comment: string | null;
}

export interface ScheduleRule {
  id: number;
  created_at: string;
  teacher_id: number;
  class_id: number;
  weekday: number; // 0 = Sunday … 6 = Saturday
  title: string;
  start_time: string;
  end_time: string;
  location: string | null;
  valid_from: string;
  valid_until: string | null;
}
