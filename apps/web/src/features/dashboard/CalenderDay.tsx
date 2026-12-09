interface CalendarDayProps {
  date: Date;
  isSelected: boolean;
  isToday: boolean;
  scheduleCount?: number;
  onClick: () => void;
}

export default function CalendarDay({
  date,
  isSelected,
  isToday,
  scheduleCount = 0,
  onClick,
}: CalendarDayProps) {
  const dots = Math.min(scheduleCount, 3);

  return (
    <button
      onClick={onClick}
      aria-pressed={isSelected}
      aria-label={`${date.toDateString()}${scheduleCount ? `, ${scheduleCount} sessions` : ""}`}
      className={`
        relative flex aspect-square items-center justify-center
        rounded-[1.2rem] text-[1.4rem] tabular-nums
        transition-colors duration-150 sm:text-[1.5rem]
        ${
          isSelected
            ? "bg-forest font-semibold text-cream"
            : isToday
              ? "bg-sage font-semibold text-forest hover:bg-sage/80"
              : scheduleCount
                ? "font-medium text-forest hover:bg-forest/[0.05]"
                : "text-forest/45 hover:bg-forest/[0.05] hover:text-forest"
        }
      `}
    >
      {date.getDate()}

      {dots > 0 && (
        <span className="absolute bottom-[0.6rem] flex gap-[0.3rem] sm:bottom-[0.8rem]">
          {Array.from({ length: dots }, (_, i) => (
            <span
              key={i}
              className={`h-[0.4rem] w-[0.4rem] rounded-full sm:h-[0.5rem] sm:w-[0.5rem] ${
                isSelected ? "bg-leaf" : "bg-moss/70"
              }`}
            />
          ))}
        </span>
      )}
    </button>
  );
}
