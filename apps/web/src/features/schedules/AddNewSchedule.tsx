import { HiPlus } from "react-icons/hi2";
import Modal from "../../components/Modal";
import CreateScheduleForm from "./CreateScheduleForm";

interface AddNewScheduleProps {
  selectedDate: Date;
}

export default function AddNewSchedule({ selectedDate }: AddNewScheduleProps) {
  return (
    <Modal>
      <Modal.Open opens="schedule-form">
        <button
          className="
            inline-flex items-center gap-[0.6rem] rounded-full bg-forest
            px-[1.6rem] py-[1rem] text-[1.3rem] font-semibold text-cream
            transition-colors duration-200 hover:bg-moss active:scale-[0.98]
            sm:px-[2rem] sm:py-[1.1rem] sm:text-[1.4rem]
          "
        >
          <HiPlus className="text-[1.6rem]" />
          <span className="sm:hidden">Schedule</span>
          <span className="hidden sm:inline">New schedule</span>
        </button>
      </Modal.Open>

      <Modal.Window name="schedule-form">
        <CreateScheduleForm selectedDate={selectedDate} />
      </Modal.Window>
    </Modal>
  );
}