import ErrorMessage from "../../components/ErrorMessage";
import { useTeacherStudentActivity } from "./useTeacherStudentActivity";
import { ActivityItem } from "./ActivityItem";

export default function RecentStudentActivity() {
  const { activities, error, isLoading } = useTeacherStudentActivity();

  return (
    <section
      className="w-full min-w-0 animate-rise rounded-[2.4rem] bg-cream p-[1.6rem] sm:p-[2.4rem] lg:p-[2.8rem]"
      style={{ animationDelay: "380ms" }}
    >
      <div className="mb-[2rem] flex items-end justify-between gap-[1.6rem]">
        <div>
          <p className="text-[1.2rem] font-semibold uppercase tracking-[0.16em] text-moss/70">
            Activity
          </p>
          <h2 className="mt-[0.4rem] text-[2rem] font-bold tracking-[-0.01em] text-forest sm:text-[2.2rem]">
            Recent from your students
          </h2>
        </div>

        <span className="inline-flex shrink-0 items-center gap-[0.8rem] text-[1.2rem] font-semibold text-moss">
          <span className="h-[0.7rem] w-[0.7rem] animate-pulse-ring rounded-full bg-leaf" />
          Live
        </span>
      </div>

      {isLoading && (
        <div className="grid grid-cols-1 gap-x-[3.2rem] md:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="my-[1rem] h-[7rem] animate-pulse rounded-[1.4rem] bg-forest/[0.05]" />
          ))}
        </div>
      )}

      {error && <ErrorMessage message="Student activity could not be loaded." />}

      {!isLoading && !error && !activities.length && (
        <div className="rounded-[1.6rem] border border-dashed border-forest/15 py-[4.8rem] text-center">
          <p className="text-[1.6rem] font-semibold text-forest">No activity yet</p>
          <p className="mx-auto mt-[0.4rem] max-w-[36rem] text-[1.3rem] text-forest/55">
            When students join your classes or submit assignments, they'll show up here.
          </p>
        </div>
      )}

      {!isLoading && !error && !!activities.length && (
        <div className="grid max-h-[56rem] grid-cols-1 gap-x-[3.2rem] overflow-y-auto pr-[0.4rem] md:grid-cols-2 xl:grid-cols-1 min-[1700px]:grid-cols-2">
          {activities.map((activity, i) => (
            <ActivityItem key={activity.id} activity={activity} index={i} />
          ))}
        </div>
      )}
    </section>
  );
}
