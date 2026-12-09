import {
  HiOutlineClock,
  HiOutlineMapPin,
  HiPlus,
  HiOutlineClipboardDocumentList,
  HiCheck,
} from "react-icons/hi2";
import Modal from "../../components/Modal";
import CreateClassForm from "../classes/CreateClassForm";
import CreateAssignmentsForm from "../assignments/CreateAssignmentsForm";
import useTeacher from "../authentication/useTeacher";
import { useSchedulesByDate } from "../schedules/useSchedulesByDate";

function getGreeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function toMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export default function DashboardHero() {
  const { teacher } = useTeacher();
  const now = new Date();
  const today = now.toLocaleDateString("en-CA");
  const { schedules = [], isLoading } = useSchedulesByDate(today);

  const firstName = teacher?.full_name?.trim().split(" ").pop() || "Teacher";
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const activeSessions = schedules
    .filter((s) => s.status !== "cancelled")
    .sort((a, b) => a.start_time.localeCompare(b.start_time));

  const upcoming = activeSessions.filter(
    (s) => toMinutes(s.end_time) >= nowMinutes,
  );
  const nextSession = upcoming[0];
  const isLive =
    !!nextSession && toMinutes(nextSession.start_time) <= nowMinutes;

  const dateLabel = now.toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const summary = isLoading
    ? "Loading your day…"
    : activeSessions.length === 0
      ? "No sessions today. A quiet moment to plan ahead."
      : upcoming.length === 0
        ? `All ${activeSessions.length} session${activeSessions.length > 1 ? "s" : ""} done for today. Nice work.`
        : upcoming.length < activeSessions.length
          ? `${upcoming.length} of ${activeSessions.length} sessions still to go today.`
          : `${activeSessions.length} session${activeSessions.length > 1 ? "s" : ""} ahead of you today.`;

  return (
    <section className="grid animate-rise gap-[1.6rem] lg:grid-cols-[minmax(0,1fr)_36rem]">
      {/* Greeting */}
      <div className="flex flex-col justify-between rounded-[2.4rem] bg-cream p-[2.4rem] sm:p-[3.2rem] lg:p-[4rem]">
        <div>
          <p className="flex items-center gap-[0.8rem] text-[1.2rem] font-semibold uppercase tracking-[0.16em] text-moss/70">
            <span className="h-[0.6rem] w-[0.6rem] rounded-full bg-leaf" />
            {dateLabel}
          </p>

          <h1 className="mt-[1.6rem] text-[3rem] font-bold leading-[1.1] tracking-[-0.02em] text-forest sm:text-[3.8rem] lg:text-[4.4rem]">
            {getGreeting(now.getHours())},{" "}
            <span className="text-moss">{firstName}.</span>
          </h1>

          <p className="mt-[1rem] text-[1.5rem] text-forest/60 sm:text-[1.6rem]">
            {summary}
          </p>
        </div>

        <div className="mt-[3.2rem] flex flex-wrap gap-[1rem]">
          <Modal>
            <Modal.Open opens="class-form">
              <button
                type="button"
                className="inline-flex items-center gap-[0.8rem] rounded-full bg-forest px-[2rem] py-[1.1rem] text-[1.4rem] font-semibold text-cream transition-colors duration-200 hover:bg-moss active:scale-[0.98]"
              >
                <HiPlus className="text-[1.6rem]" />
                Create class
              </button>
            </Modal.Open>
            <Modal.Window name="class-form">
              <CreateClassForm />
            </Modal.Window>
          </Modal>

          <Modal>
            <Modal.Open opens="assignment-form">
              <button
                type="button"
                className="inline-flex items-center gap-[0.8rem] rounded-full border border-forest/15 px-[2rem] py-[1.1rem] text-[1.4rem] font-semibold text-forest transition-colors duration-200 hover:border-forest/30 hover:bg-forest/[0.04] active:scale-[0.98]"
              >
                <HiOutlineClipboardDocumentList className="text-[1.6rem]" />
                New assignment
              </button>
            </Modal.Open>
            <Modal.Window name="assignment-form">
              <CreateAssignmentsForm />
            </Modal.Window>
          </Modal>
        </div>
      </div>

      {/* Up next */}
      <div className="flex flex-col rounded-[2.4rem] bg-sage p-[2.4rem] sm:p-[2.8rem]">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-[0.8rem] text-[1.2rem] font-semibold uppercase tracking-[0.16em] text-moss">
            {isLive && (
              <span className="h-[0.7rem] w-[0.7rem] animate-pulse-ring rounded-full bg-moss" />
            )}
            {isLive ? "Happening now" : nextSession ? "Up next" : "Today"}
          </p>
          <span className="text-[1.2rem] font-semibold text-moss/70">
            {activeSessions.length} today
          </span>
        </div>

        {nextSession ? (
          <div className="mt-auto pt-[2.4rem]">
            <p className="text-[3.2rem] font-bold leading-none tracking-[-0.02em] text-forest tabular-nums">
              {nextSession.start_time.slice(0, 5)}
            </p>
            <h3 className="mt-[1.2rem] truncate text-[1.8rem] font-semibold text-forest">
              {nextSession.title}
            </h3>
            {nextSession.classes && (
              <p className="truncate text-[1.3rem] text-forest/60">
                {nextSession.classes.class_name}
              </p>
            )}

            <div className="mt-[1.6rem] flex flex-wrap gap-x-[1.6rem] gap-y-[0.6rem] text-[1.3rem] text-forest/70">
              <span className="inline-flex items-center gap-[0.6rem]">
                <HiOutlineClock />
                {nextSession.start_time.slice(0, 5)}–{nextSession.end_time.slice(0, 5)}
              </span>
              {nextSession.location && (
                <span className="inline-flex min-w-0 items-center gap-[0.6rem]">
                  <HiOutlineMapPin className="shrink-0" />
                  <span className="truncate">{nextSession.location}</span>
                </span>
              )}
            </div>

            {upcoming.length > 1 && (
              <ul className="mt-[1.8rem] space-y-[0.6rem] border-t border-forest/10 pt-[1.4rem]">
                {upcoming.slice(1, 3).map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-[1.2rem] text-[1.3rem]"
                  >
                    <span className="truncate text-forest/75">{s.title}</span>
                    <span className="shrink-0 font-semibold text-forest/50 tabular-nums">
                      {s.start_time.slice(0, 5)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="mt-auto pt-[2.4rem]">
            <p className="text-[2.4rem] font-bold tracking-[-0.01em] text-forest">
              {isLoading
                ? "Checking your schedule…"
                : activeSessions.length
                  ? "Done for today."
                  : "All clear."}
            </p>
            {!isLoading && (
              <p className="mt-[0.4rem] text-[1.3rem] text-forest/60">
                {activeSessions.length
                  ? "Every session today has wrapped up."
                  : "Nothing on the schedule today."}
              </p>
            )}

            {activeSessions.length > 0 && (
              <ul className="mt-[1.8rem] space-y-[0.6rem] border-t border-forest/10 pt-[1.4rem]">
                {activeSessions.slice(0, 3).map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-[1.2rem] text-[1.3rem]"
                  >
                    <span className="flex min-w-0 items-center gap-[0.8rem] text-forest/70">
                      <HiCheck className="shrink-0 text-moss" />
                      <span className="truncate">{s.title}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-forest/45 tabular-nums">
                      {s.start_time.slice(0, 5)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
