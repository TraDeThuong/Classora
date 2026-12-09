import { api } from "./apiClient";

interface AddStudentToClassData {
  classId: number;
  studentId: number;
}

/** Capacity and duplicates are checked on the server. */
export async function addStudentToClass({ classId, studentId }: AddStudentToClassData) {
  return api<{ id: number; class_id: number; student_id: number }>(
    `/teacher/classes/${classId}/students`,
    { method: "POST", body: { studentId } },
  );
}

export async function deleteClassStudent(classStudentId: number) {
  await api<void>(`/teacher/class-students/${classStudentId}`, { method: "DELETE" });
}
