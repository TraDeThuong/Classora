import type { AssignmentQuestion } from "@classora/shared/types/assignments";
import type {
  ResultAnswer,
  ResultStatus,
  StudentAssignmentStatus,
} from "@classora/shared/types/results";
import type { AssignmentRow, ResultRow } from "../db/schema";
import { badRequest } from "./http";
import { isPast } from "./dates";

/** Students must never receive the answer key. */
export function sanitizeQuestions(questions: AssignmentQuestion[] = []) {
  return questions.map(({ id, order, type, questionText, points, options }) => ({
    id,
    order,
    type,
    questionText,
    points,
    options,
  }));
}

export function getStudentAssignmentStatus(
  assignment: Pick<AssignmentRow, "due_date" | "allow_late_submit">,
  result?: Pick<ResultRow, "status" | "submitted_at"> | null,
  now = new Date(),
): StudentAssignmentStatus {
  if (result?.status === "graded") return "graded";
  if (result?.submitted_at) return result.status === "late" ? "late" : "submitted";
  if (isPast(assignment.due_date, now) && !assignment.allow_late_submit) return "closed";
  return "not_started";
}

/** Status the teacher sees per student, including "missing" for no submission. */
export function getDisplayResultStatus(
  result: Pick<ResultRow, "status" | "submitted_at"> | undefined,
  dueDate: Date | null,
  now = new Date(),
): ResultStatus {
  if (result?.status === "graded") return "graded";
  if (!result?.submitted_at) return isPast(dueDate, now) ? "missing" : "pending";
  if (dueDate && result.submitted_at > dueDate) return "late";
  return result.status;
}

/**
 * Keep only answers to real questions, drop any client-sent score, and
 * score multiple choice answers on the server.
 */
export function normalizeAnswers(
  questions: AssignmentQuestion[],
  answers: ResultAnswer[],
): ResultAnswer[] {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const seen = new Set<string>();

  return answers.map((answer) => {
    const question = byId.get(answer.questionId);
    if (!question) throw badRequest("Answer refers to a question that does not exist");
    if (question.type !== answer.type) throw badRequest("Answer type does not match the question");
    if (seen.has(answer.questionId)) throw badRequest("Each question can only be answered once");
    seen.add(answer.questionId);

    if (question.type === "mcq") {
      const selected = answer.selectedOption;
      if (selected !== undefined && selected >= (question.options?.length ?? 0)) {
        throw badRequest("Selected option does not exist");
      }
      return {
        questionId: answer.questionId,
        type: "mcq",
        selectedOption: selected,
        score: selected !== undefined && selected === question.correctAnswer ? question.points : 0,
      };
    }

    return { questionId: answer.questionId, type: "essay", text: answer.text ?? "" };
  });
}

/** Student-visible: published, and the publish time (if any) has passed. */
export function isVisibleToStudents(
  assignment: Pick<AssignmentRow, "status" | "published_at">,
  now = new Date(),
) {
  return (
    assignment.status === "published" &&
    (assignment.published_at === null || assignment.published_at <= now)
  );
}
