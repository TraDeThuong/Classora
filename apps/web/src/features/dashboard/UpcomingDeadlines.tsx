import { Link } from "react-router-dom";
import ErrorMessage from "../../components/ErrorMessage";
import { useAssignments } from "../assignments/useAssignments";
import { useClasses } from "../classes/useClasses";
import DashCard, { DashEmpty, DashSkeleton } from "./DashCard";

function daysLeft(due: Date) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfDue = new Date(due);
  startOfDue.setHours(0, 0, 0, 0);
  return Math.round((startOfDue.getTime() - startOfToday.getTime()) / 86400000);
}

function dueLabel(days: number) {
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

export default function UpcomingDeadlines() {
  const { assignments = [], isLoading, error } = useAssignments();
  const { classes = [] } = useClasses();

  const now = new Date();
  const upcoming = assignments
    .filter((a) => a.status === "published" && a.due_date && new Date(a.due_date) >= now)
    .sort((a, b) => a.due_date!.localeCompare(b.due_date!));

  const className = (id: number) =>
    classes.find((c) => c.id === id)?.class_name ?? "Class";

  return (
    <DashCard
      eyebrow="Deadlines"
      title="Coming up"
      link={{ to: "/teacher/assignments", label: "All" }}
      delay={300}
    >
      {isLoading && <DashSkeleton />}
      {error && <ErrorMessage message="Assignments could not be loaded." />}

      {!isLoading && !error && upcoming.length === 0 && (
        <DashEmpty title="No deadlines ahead" text="Published assignments with a due date show up here." />
      )}

      {!isLoading && !error && upcoming.length > 0 && (
        <ul className="-mx-[1rem]">
          {upcoming.slice(0, 4).map((a) => {
            const due = new Date(a.due_date!);
            const days = daysLeft(due);
            return (
              <li key={a.id}>
                <Link
                  to={`/teacher/assignments/${a.id}`}
                  className="flex items-center gap-[1.4rem] rounded-[1.4rem] px-[1rem] py-[1rem] transition-colors hover:bg-forest/[0.04]"
                >
                  <div className="flex h-[4.6rem] w-[4.6rem] shrink-0 flex-col items-center justify-center rounded-[1.2rem] bg-forest/[0.05] leading-none">
                    <span className="text-[1rem] font-semibold uppercase tracking-wide text-moss/70">
                      {due.toLocaleDateString("en-US", { month: "short" })}
                    </span>
                    <span className="mt-[0.3rem] text-[1.7rem] font-bold text-forest tabular-nums">
                      {due.getDate()}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[1.4rem] font-semibold text-forest">{a.title}</p>
                    <p className="truncate text-[1.2rem] text-forest/50">{className(a.class_id)}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-[1rem] py-[0.3rem] text-[1.1rem] font-semibold ${
                      days <= 1 ? "bg-forest text-sage" : "border border-moss/25 text-moss"
                    }`}
                  >
                    {dueLabel(days)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </DashCard>
  );
}
