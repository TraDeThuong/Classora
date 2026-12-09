import type { AssignmentResultRow, GradeResultData, Result, ResultAnswer } from "../types/results";
import { api } from "./apiClient";

interface ResultRecord extends Result {
  answers?: ResultAnswer[] | null;
}

export async function getAssignmentResults(assignmentId: number) {
  return api<AssignmentResultRow[]>(`/teacher/assignments/${assignmentId}/results`);
}

export async function gradeResult({ resultId, score, feedback }: GradeResultData) {
  return api<ResultRecord>(`/teacher/results/${resultId}/grade`, {
    method: "PATCH",
    body: { score, feedback },
  });
}

export async function getTeacherResults() {
  return api<ResultRecord[]>("/teacher/results");
}
