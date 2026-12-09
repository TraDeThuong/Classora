import { Link } from "react-router-dom";
import { HiChevronRight } from "react-icons/hi2";
import ErrorMessage from "../../components/ErrorMessage";
import { useTeacherResults } from "../results/useTeacherResults";
import { useAssignments } from "../assignments/useAssignments";
import { useStudentsByTeacher } from "../students/StudentsByTeacher";
import DashCard, { DashEmpty, DashSkeleton } from "./DashCard";

function timeAgo(value: string) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 60) return `${Math.max(minutes, 1)}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function NeedsGrading() {
  const { results, isLoading, error } = useTeacherResults();
  const { assignments = [] } = useAssignments();
  const { students = [] } = useStudentsByTeacher();

  // API trả bản ghi thô → ghép tên bài tập / học sinh từ dữ liệu đã cache
  const assignmentTitle = (id: number) =>
    assignments.find((a) => a.id === id)?.title ?? "Assignment";
  const studentName = (id: number) =>
    students.find((st) => st.id === id)?.full_name ?? "Student";

  const toGrade = results
    .filter((r) => r.submitted_at && r.status !== "graded" && r.status !== "missing")
    .sort((a, b) => a.submitted_at!.localeCompare(b.submitted_at!));

  return (
    <DashCard
      eyebrow="To grade"
      title={
        <>
          {toGrade.length} submission{toGrade.length === 1 ? "" : "s"} waiting
        </>
      }
      link={{ to: "/teacher/assignments", label: "All" }}
      delay={240}
    >
      {isLoading && <DashSkeleton />}
      {error && <ErrorMessage message="Submissions could not be loaded." />}

      {!isLoading && !error && toGrade.length === 0 && (
        <DashEmpty title="Inbox zero" text="Every submission has been graded." />
      )}

      {!isLoading && !error && toGrade.length > 0 && (
        <ul className="-mx-[1rem]">
          {toGrade.slice(0, 4).map((r) => (
            <li key={r.id}>
              <Link
                to={`/teacher/assignments/${r.assignment_id}`}
                className="group flex items-center gap-[1.2rem] rounded-[1.4rem] px-[1rem] py-[1.1rem] transition-colors hover:bg-forest/[0.04]"
              >
                <span
                  className={`h-[0.8rem] w-[0.8rem] shrink-0 rounded-full ${
                    r.status === "late" ? "bg-[#b4532a]" : "bg-leaf"
                  }`}
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[1.4rem] font-semibold text-forest">
                    {r.assignment_title ?? assignmentTitle(r.assignment_id)}
                  </p>
                  <p className="truncate text-[1.2rem] text-forest/50">
                    {r.student_name ?? studentName(r.student_id)}
                    {r.status === "late" && (
                      <span className="font-semibold text-[#9a3412]"> · Late</span>
                    )}
                  </p>
                </div>
                <span className="shrink-0 text-[1.2rem] text-forest/40 tabular-nums">
                  {timeAgo(r.submitted_at!)}
                </span>
                <HiChevronRight className="shrink-0 text-[1.5rem] text-forest/25 transition-transform group-hover:translate-x-0.5 group-hover:text-forest/60" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {toGrade.length > 4 && (
        <p className="mt-[1rem] text-[1.2rem] text-forest/45">
          +{toGrade.length - 4} more waiting
        </p>
      )}
    </DashCard>
  );
}
