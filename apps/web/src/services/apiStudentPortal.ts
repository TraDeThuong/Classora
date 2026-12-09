import type { Result, StudentAssignment, SubmitAssignmentData } from "../types/results";
import type { StudentSchedule } from "../types/schedule";
import type { Student, StudentClass } from "../types/students";
import { api } from "./apiClient";

export async function getStudentClasses() {
  return api<StudentClass[]>("/student/classes");
}

export async function joinClassByCode(classCode: string) {
  const code = classCode.trim().toUpperCase();
  if (!code) throw new Error("Class code is required");
  return api<{ id: number; class_id: number }>("/student/classes/join", {
    method: "POST",
    body: { classCode: code },
  });
}

/** The server strips the answer key before sending these. */
export async function getStudentAssignments() {
  return api<StudentAssignment[]>("/student/assignments");
}

export async function getStudentAssignmentDetail(assignmentId: number) {
  return api<StudentAssignment>(`/student/assignments/${assignmentId}`);
}

/** Deadline, late status and multiple choice scoring are decided on the server. */
export async function submitStudentAssignment({ assignmentId, answers }: SubmitAssignmentData) {
  return api<Result>(`/student/assignments/${assignmentId}/submit`, {
    method: "POST",
    body: { answers },
  });
}

export async function getStudentResults() {
  return api<StudentAssignment[]>("/student/results");
}

export async function getStudentSchedules() {
  return api<StudentSchedule[]>("/student/schedules");
}

export async function updateStudentProfile({
  full_name,
  avatar_url,
  date_of_birth,
}: {
  full_name: string;
  avatar_url: string;
  date_of_birth: string;
}) {
  return api<Student>("/student/profile", {
    method: "PATCH",
    body: { full_name, avatar_url, date_of_birth },
  });
}
