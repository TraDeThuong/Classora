import type { Schedule, ScheduleStatus } from "../types/schedule";
import { api, query } from "./apiClient";

export type TeacherSchedule = Schedule & {
  created_at: string;
  teacher_id: number;
  class_id: number;
};

export async function getSchedules() {
  return api<TeacherSchedule[]>("/teacher/schedules");
}

export async function createSchedule(newSchedule: {
  class_id: number;
  title: string;
  note?: string;
  teaching_date: string;
  start_time: string;
  end_time: string;
  location?: string;
  status?: string;
}) {
  return api<TeacherSchedule>("/teacher/schedules", { method: "POST", body: newSchedule });
}

export async function getSchedulesByDate(date: string) {
  return api<TeacherSchedule[]>(`/teacher/schedules${query({ date })}`);
}

export async function deleteSchedule(id: number) {
  await api<void>(`/teacher/schedules/${id}`, { method: "DELETE" });
}

export async function updateScheduleStatus({
  id,
  status,
}: {
  id: number;
  status: ScheduleStatus;
}) {
  return api<TeacherSchedule>(`/teacher/schedules/${id}/status`, {
    method: "PATCH",
    body: { status },
  });
}

export async function rescheduleSession({
  id,
  ...data
}: {
  id: number;
  teaching_date: string;
  start_time: string;
  end_time: string;
}) {
  return api<TeacherSchedule>(`/teacher/schedules/${id}/reschedule`, { method: "POST", body: data });
}
