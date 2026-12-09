import type { Assignment } from "../types/assignments";
import { api, query } from "./apiClient";

export interface AssignmentQuestion {
  id: string;
  order: number;
  type: "mcq" | "essay";
  questionText: string;
  points: number;
  options?: string[];
  correctAnswer?: number;
}

export interface NewAssignment {
  class_id: number;
  title: string;
  description: string | null;
  type: "mcq" | "essay" | "mixed";
  total_score: number;
  due_date: string | null;
  allow_late_submit: boolean;
  published_at: string | null;
  status: "draft" | "published" | "archived";
  questions: AssignmentQuestion[];
}

export type AssignmentWithTeacher = Assignment & { teachers: { full_name: string } | null };

export async function createAssignment(newAssignment: NewAssignment) {
  return api<Assignment>("/teacher/assignments", { method: "POST", body: newAssignment });
}

export async function getAssignments() {
  return api<Assignment[]>("/teacher/assignments");
}

export async function getAssignmentsByClassId(classId: number) {
  return api<Assignment[]>(`/teacher/assignments${query({ classId })}`);
}

export async function deleteAssignment(id: number) {
  await api<void>(`/teacher/assignments/${id}`, { method: "DELETE" });
}

export async function getAssignmentDetail(id: number) {
  return api<AssignmentWithTeacher>(`/teacher/assignments/${id}`);
}

export async function updateAssignment(id: number, newData: NewAssignment): Promise<Assignment> {
  return api<Assignment>(`/teacher/assignments/${id}`, { method: "PUT", body: newData });
}

export async function updateAssignmentStatus({
  id,
  status,
}: {
  id: number;
  status: "published" | "archived" | "draft";
}) {
  return api<Assignment>(`/teacher/assignments/${id}/status`, {
    method: "PATCH",
    body: { status },
  });
}
