import type { AttendanceStatus } from "../constants";
import type { ScheduleStatus } from "./schedule";

/** One roster row for a session; status is null until the teacher marks it. */
export interface AttendanceRow {
  student_id: number;
  full_name: string;
  email: string;
  avatar_url: string | null;
  status: AttendanceStatus | null;
  comment: string | null;
}

export interface SessionAttendance {
  session: {
    id: number;
    class_id: number;
    class_name: string;
    title: string;
    teaching_date: string;
    start_time: string;
    end_time: string;
    status: ScheduleStatus;
    lesson_summary: string | null;
  };
  records: AttendanceRow[];
}

/** Month grid for one class: sessions as columns, students as rows. */
export interface ClassAttendanceMonth {
  sessions: {
    id: number;
    teaching_date: string;
    start_time: string;
    status: ScheduleStatus;
  }[];
  students: {
    student_id: number;
    full_name: string;
    email: string;
    /** session id -> status */
    marks: Record<number, AttendanceStatus>;
  }[];
}
