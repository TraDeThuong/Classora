import type { ClassStudent, Student, TeacherStudent } from "../types/students";
import { api, query } from "./apiClient";

export async function searchStudentsByEmail(email: string, classId: number) {
  if (!email || email.length < 2) return [];
  return api<Pick<Student, "id" | "full_name" | "email" | "avatar_url" | "status">[]>(
    `/teacher/classes/${classId}/student-search${query({ email })}`,
  );
}

export async function getStudentsByClassId(classId: number) {
  return api<ClassStudent[]>(`/teacher/classes/${classId}/students`);
}

export async function getStudentsByTeacher() {
  return api<TeacherStudent[]>("/teacher/students");
}
