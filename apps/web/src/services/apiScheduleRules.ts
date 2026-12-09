import type { ScheduleRule } from "../types/schedule";
import { api } from "./apiClient";

export interface NewScheduleRule {
  class_id: number;
  weekdays: number[];
  title: string;
  start_time: string;
  end_time: string;
  location?: string | null;
  valid_from: string;
  valid_until?: string | null;
}

export async function getScheduleRules(classId: number) {
  return api<ScheduleRule[]>(`/teacher/classes/${classId}/schedule-rules`);
}

export async function createScheduleRules(rule: NewScheduleRule) {
  return api<{ rules: ScheduleRule[]; sessions_created: number }>("/teacher/schedule-rules", {
    method: "POST",
    body: rule,
  });
}

export async function deleteScheduleRule(id: number) {
  await api<void>(`/teacher/schedule-rules/${id}`, { method: "DELETE" });
}
