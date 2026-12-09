const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

interface SchedulePanelHeaderProps {
  selectedDate: Date;
  totalSchedules: number;
}

export default function SchedulePanelHeader({
  selectedDate,
  totalSchedules,
}: SchedulePanelHeaderProps) {
  return (
    <div className="mb-[1.6rem] flex items-baseline justify-between gap-[1.2rem]">
      <h3 className="text-[1.8rem] font-semibold text-forest">
        {monthNames[selectedDate.getMonth()]} {selectedDate.getDate()},{" "}
        {selectedDate.getFullYear()}
      </h3>

      <p className="shrink-0 text-[1.3rem] text-forest/50">
        {totalSchedules} planned
      </p>
    </div>
  );
}