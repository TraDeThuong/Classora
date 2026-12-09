import { HiChevronRight } from "react-icons/hi2";
import { Link } from "react-router-dom";
import type { TeacherStudentActivity } from "../../types/activity";
import type { ResultStatus } from "../../types/results";

const statusStyles: Record<ResultStatus, string> = {
  pending: "border border-moss/25 text-moss",
  late: "bg-[#b4532a]/10 text-[#9a3412]",
  missing: "bg-forest/[0.06] text-forest/55",
  graded: "bg-sage text-moss",
};

function formatActivityTime(value: string) {
  const date = new Date(value);
  const diffMinutes = Math.floor((Date.now() - date.getTime()) / 60000);

  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes}m`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d`;

  return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function Avatar({ activity }: { activity: TeacherStudentActivity }) {
  if (activity.studentAvatar) {
    return (
      <img
        src={activity.studentAvatar}
        alt=""
        referrerPolicy="no-referrer"
        className="h-[4.2rem] w-[4.2rem] shrink-0 rounded-full object-cover"
      />
    );
  }

  return (
    <div className="flex h-[4.2rem] w-[4.2rem] shrink-0 items-center justify-center rounded-full bg-sage text-[1.3rem] font-bold text-moss">
      {initials(activity.studentName)}
    </div>
  );
}

export function ActivityItem({
  activity,
  index = 0,
}: {
  activity: TeacherStudentActivity;
  index?: number;
}) {
  const isSubmission = activity.type === "submitted_assignment";

  const to = isSubmission
    ? `/teacher/assignments/${activity.assignmentId}`
    : `/teacher/classes/${activity.classId}`;

  return (
    <Link
      to={to}
      style={{ animationDelay: `${320 + Math.min(index, 8) * 40}ms` }}
      className="
        group -mx-[1rem] flex min-w-0 animate-rise items-center gap-[1.4rem]
        rounded-[1.4rem] border-b border-forest/[0.07] px-[1rem] py-[1.4rem]
        transition-colors duration-150 hover:bg-forest/[0.04]
      "
    >
      <Avatar activity={activity} />

      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[1.4rem] text-forest/60 sm:line-clamp-1">
          <span className="font-semibold text-forest">{activity.studentName}</span>{" "}
          {isSubmission ? "submitted" : "joined"}{" "}
          <span className="font-medium text-forest">
            {isSubmission ? activity.assignmentTitle : activity.className}
          </span>
        </p>

        <div className="mt-[0.4rem] flex min-w-0 items-center gap-[0.8rem] text-[1.2rem] text-forest/45">
          <span className="shrink-0 tabular-nums">{formatActivityTime(activity.createdAt)}</span>
          {isSubmission && (
            <>
              <span className="shrink-0">·</span>
              <span className="truncate">{activity.className}</span>
            </>
          )}
        </div>
      </div>

      {isSubmission && activity.status ? (
        <span
          className={`shrink-0 rounded-full px-[1rem] py-[0.3rem] text-[1.1rem] font-semibold capitalize ${statusStyles[activity.status]}`}
        >
          {activity.status}
        </span>
      ) : !isSubmission ? (
        <span className="shrink-0 rounded-full bg-forest px-[1rem] py-[0.3rem] text-[1.1rem] font-semibold text-sage">
          New
        </span>
      ) : null}

      <HiChevronRight className="hidden shrink-0 text-[1.6rem] text-forest/25 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-forest/60 sm:block" />
    </Link>
  );
}
