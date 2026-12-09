import Calendar from "../../features/dashboard/Calender";
import Total from "../../features/dashboard/Total";
import DashboardHero from "../../features/dashboard/DashboardHero";
import RecentStudentActivity from "../../features/dashboard/RecentStudentActivity";
import NeedsGrading from "../../features/dashboard/NeedsGrading";
import UpcomingDeadlines from "../../features/dashboard/UpcomingDeadlines";
import TuitionOverview from "../../features/dashboard/TuitionOverview";

export default function Dashboard() {
  return (
    <div className="flex w-full flex-col gap-[1.6rem] lg:gap-[2rem]">
      <DashboardHero />
      <Total />

      <div className="grid gap-[1.6rem] lg:gap-[2rem] 2xl:grid-cols-[minmax(0,1fr)_44rem]">
        <Calendar />
        <div className="grid content-start gap-[1.6rem] md:grid-cols-2 lg:gap-[2rem] 2xl:grid-cols-1">
          <NeedsGrading />
          <UpcomingDeadlines />
        </div>
      </div>

      <div className="grid gap-[1.6rem] lg:gap-[2rem] xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <TuitionOverview />
        <RecentStudentActivity />
      </div>
    </div>
  );
}
