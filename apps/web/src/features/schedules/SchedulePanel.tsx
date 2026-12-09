import type { Schedule } from "../../types/schedule";
import SchedulePanelHeader from "./SchedulePanelHeader";
import ScheduleCard from "./ScheduleCard";
import EmptySchedule from "./EmptySchedule";
import Spinner from "../../components/Spinner";

interface SchedulePanelProps {
  selectedDate: Date;
  schedules: Schedule[];
  isLoading?: boolean;
}

export default function SchedulePanel({
  selectedDate,
  schedules,
  isLoading = false,
}: SchedulePanelProps) {
  return (
    <div
      className="
        h-full rounded-[2rem] bg-forest/[0.04]
        p-[1.4rem] sm:p-[2rem]
      "
    >
      <SchedulePanelHeader
        selectedDate={selectedDate}
        totalSchedules={schedules.length}
      />

      {isLoading ? (
        <div className="flex min-h-48 items-center justify-center sm:min-h-72">
          <Spinner />
        </div>
      ) : schedules.length === 0 ? (
        <EmptySchedule />
      ) : (
        <div
          className="
            max-h-[48rem] space-y-[1rem] overflow-y-auto pr-[0.4rem]
          "
        >
          {schedules.map((schedule) => (
            <ScheduleCard key={schedule.id} schedule={schedule} />
          ))}
        </div>
      )}
    </div>
  );
}