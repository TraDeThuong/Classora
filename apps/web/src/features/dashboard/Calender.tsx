import { useState } from "react";
import { HiChevronLeft, HiChevronRight } from "react-icons/hi2";
import CalendarDay from "./CalenderDay";
import SchedulePanel from "../schedules/SchedulePanel";
import AddNewSchedule from "../schedules/AddNewSchedule";
import { useSchedules } from "../schedules/useSchedules";
import FullPageLoader from "../../components/FullPageLoader";
import { useSchedulesByDate } from "../schedules/useSchedulesByDate";

const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function Calendar() {

  function formatDate(date: Date) {
    return date.toLocaleDateString("en-CA");
  }
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());


    const { schedules = [] , isLoading : schedulesLoading} = useSchedules();
    const selectedDateString = formatDate(selectedDate);
    const { schedules: schedulesByDate =[] , isLoading: isLoadingSchedulesByDate } = useSchedulesByDate(selectedDateString)

  const currentMonth = currentDate.getMonth();
  const currentYear = currentDate.getFullYear();

  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const calendarDays = Array.from({ length: 42 }, (_, index) => {
    const dayNumber = index - firstDayOfMonth + 1;

    if (dayNumber < 1 || dayNumber > daysInMonth) return null;

    return new Date(currentYear, currentMonth, dayNumber);
  });

  if (schedulesLoading) return <FullPageLoader/>


  function handlePrevMonth() {
    setCurrentDate(new Date(currentYear, currentMonth - 1, 1));
  }

  function handleNextMonth() {
    setCurrentDate(new Date(currentYear, currentMonth + 1, 1));
  }

  function handleToday() {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today);
  }

  function isSameDate(date1: Date, date2: Date) {
    return (
      date1.getDate() === date2.getDate() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getFullYear() === date2.getFullYear()
    );
  }

  function scheduleCount(date: Date) {
    const key = formatDate(date);
    return schedules.filter((schedule) => schedule.teaching_date === key).length;
  }

  function handleSelectDate(date: Date) {
    setSelectedDate(date);
  }

  const monthSessions = schedules.filter((s) => {
    const [y, m] = s.teaching_date.split("-").map(Number);
    return y === currentYear && m === currentMonth + 1;
  }).length;

  const navBtn =
    "flex h-[3.4rem] w-[3.4rem] items-center justify-center rounded-full border border-forest/15 text-[1.5rem] text-forest/70 transition-colors hover:border-forest/30 hover:bg-forest/[0.04] hover:text-forest";

  return (
    <section
      className="w-full min-w-0 animate-rise rounded-[2.4rem] bg-cream p-[1.6rem] sm:p-[2.4rem] lg:p-[2.8rem]"
      style={{ animationDelay: "200ms" }}
    >
      <div className="mb-[2.4rem] flex flex-row items-end justify-between gap-[1.6rem]">
        <div>
          <p className="text-[1.2rem] font-semibold uppercase tracking-[0.16em] text-moss/70">
            Calendar
          </p>
          <h2 className="mt-[0.4rem] text-[2rem] font-bold tracking-[-0.01em] text-forest sm:text-[2.2rem]">
            {monthSessions} session{monthSessions === 1 ? "" : "s"} in {monthNames[currentMonth]}
          </h2>
        </div>

        <div className="shrink-0">
          <AddNewSchedule selectedDate={selectedDate} />
        </div>
      </div>

      <div className="grid gap-[2.4rem] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-[3.2rem]">
        <div>
          <div className="mb-[1.6rem] flex items-center justify-between gap-[1.2rem]">
            <h3 className="whitespace-nowrap text-[1.7rem] font-semibold text-forest sm:text-[1.8rem]">
              {monthNames[currentMonth]}{" "}
              <span className="font-normal text-forest/40">{currentYear}</span>
            </h3>

            <div className="flex items-center gap-[0.6rem]">
              <button onClick={handleToday} className="h-[3.4rem] rounded-full border border-forest/15 px-[1.4rem] text-[1.3rem] font-semibold text-forest/70 transition-colors hover:border-forest/30 hover:bg-forest/[0.04] hover:text-forest">
                Today
              </button>
              <button onClick={handlePrevMonth} aria-label="Previous month" className={navBtn}>
                <HiChevronLeft />
              </button>
              <button onClick={handleNextMonth} aria-label="Next month" className={navBtn}>
                <HiChevronRight />
              </button>
            </div>
          </div>

          <div className="mb-[0.4rem] grid grid-cols-7 gap-[0.4rem] sm:gap-[0.6rem]">
            {weekdays.map((day) => (
              <div
                key={day}
                className="py-[0.6rem] text-center text-[1.1rem] font-semibold uppercase tracking-[0.1em] text-forest/35 sm:text-[1.2rem]"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-[0.4rem] sm:gap-[0.6rem]">
            {calendarDays.map((date, index) =>
              date ? (
                <CalendarDay
                  key={index}
                  date={date}
                  isSelected={isSameDate(date, selectedDate)}
                  isToday={isSameDate(date, new Date())}
                  scheduleCount={scheduleCount(date)}
                  onClick={() => handleSelectDate(date)}
                />
              ) : (
                <div key={index} className="aspect-square" />
              ),
            )}
          </div>
        </div>

        <div className="w-full">
          <SchedulePanel
            selectedDate={selectedDate}
            schedules={schedulesByDate}
            isLoading={isLoadingSchedulesByDate}
          />
        </div>
      </div>
    </section>
  );
}
