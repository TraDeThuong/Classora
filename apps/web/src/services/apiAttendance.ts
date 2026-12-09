import type { AttendanceStatus } from "@classora/shared/constants";
import type { ClassAttendanceMonth, SessionAttendance } from "../types/attendance";
import { api, query } from "./apiClient";

export async function getSessionAttendance(sessionId: number) {
  return api<SessionAttendance>(`/teacher/schedules/${sessionId}/attendance`);
}

export async function saveSessionAttendance({
  sessionId,
  lesson_summary,
  records,
}: {
  sessionId: number;
  lesson_summary: string | null;
  records: { student_id: number; status: AttendanceStatus; comment: string | null }[];
}) {
  return api<SessionAttendance>(`/teacher/schedules/${sessionId}/attendance`, {
    method: "PUT",
    body: { lesson_summary, records },
  });
}

export async function getClassAttendance(classId: number, month: string) {
  return api<ClassAttendanceMonth>(`/teacher/classes/${classId}/attendance${query({ month })}`);
}
