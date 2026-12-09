import type { TeacherStudentActivity } from "../types/activity";
import { api } from "./apiClient";

export async function getTeacherStudentActivity() {
  return api<TeacherStudentActivity[]>("/teacher/activity");
}
