import { HiTrash } from "react-icons/hi2";
import Modal from "../../components/Modal";
import type { Schedule } from "../../types/schedule";
import Menus from "../../components/Menus";
import ConfirmDelete from "../../components/ConfirmDelete";
import { useDeleteSchedule } from "./useDeleteSchedule";
import { AiOutlineCheck } from "react-icons/ai";
import { MdOutlineCancel } from "react-icons/md";
import ConfirmStatusAction from "../../components/ConfirmStatusAction";
import { useUpdateScheduleStatus } from "./useUpdateScheduleStatus";
import { HiOutlineCalendarDays, HiOutlineClipboardDocumentCheck } from "react-icons/hi2";
import AttendanceModal from "../attendance/AttendanceModal";
import RescheduleForm from "../attendance/RescheduleForm";

function formatTime(time: string) {
  return time.slice(0, 5);
}

interface ScheduleCardProps {
  schedule: Schedule;
}

export default function ScheduleCard({ schedule}: ScheduleCardProps) {

  const statusStyles = {
    scheduled: "border border-moss/25 text-moss",
    completed: "bg-sage text-moss",
    cancelled: "bg-[#b4532a]/10 text-[#9a3412]",
  };

  const {deleteSchedule, isDeleting} = useDeleteSchedule ()
  const { updateStatus, isUpdating } = useUpdateScheduleStatus();
  return (
    <div className="rounded-[1.6rem] border border-forest/[0.08] bg-cream p-[1.4rem] sm:p-[1.6rem]">
      <div className = "flex justify-between">
        <div>
          <p className="text-[1.2rem] font-semibold text-forest/50 tabular-nums">
            {formatTime(schedule.start_time)} -{" "}
            {formatTime(schedule.end_time)}
          </p>

          <h4 className="mt-[0.2rem] text-[1.6rem] font-semibold text-forest">
            {schedule.title}
          </h4>
        </div>

        <div className="mt-4">
          <Modal>
            <Menus>
              <Menus.Menu>
                <Menus.Toggle id={String(schedule.id)} />

                <Menus.List id={String(schedule.id)}>
                  {schedule.status !== "cancelled" && (
                    <Modal.Open opens="attendance">
                      <Menus.Button icon={<HiOutlineClipboardDocumentCheck />}>
                        Attendance
                      </Menus.Button>
                    </Modal.Open>
                  )}

                  {schedule.status === "scheduled" && (
                    <Modal.Open opens="reschedule">
                      <Menus.Button icon={<HiOutlineCalendarDays />}>
                        Reschedule
                      </Menus.Button>
                    </Modal.Open>
                  )}

                  <Modal.Open opens="delete">
                    <Menus.Button icon={<HiTrash />}>
                      Delete
                    </Menus.Button>
                  </Modal.Open>

                  <Modal.Open opens="completed">
                    <Menus.Button icon={<AiOutlineCheck />}>
                      Completed
                    </Menus.Button>
                  </Modal.Open>

                  <Modal.Open opens="cancelled">
                    <Menus.Button icon={<MdOutlineCancel />}>
                      Cancel
                    </Menus.Button>
                  </Modal.Open>

                </Menus.List>
              </Menus.Menu>

              <Modal.Window name="attendance" size="md">
                <AttendanceModal sessionId={schedule.id} />
              </Modal.Window>

              <Modal.Window name="reschedule" size="sm">
                <RescheduleForm schedule={schedule} />
              </Modal.Window>

              <Modal.Window name="delete" size="sm">
                <ConfirmDelete
                  resourceName="schedule"
                  disabled={isDeleting}
                  onConfirm={() => deleteSchedule(schedule.id)}
                />
              </Modal.Window>

              <Modal.Window name="completed" size="sm">
                <ConfirmStatusAction
                  title="Mark as completed"
                  message="Are you sure this schedule has been completed?"
                  confirmLabel="Completed"
                  confirmVariation="primary"
                  disabled={isUpdating}
                  onConfirm={() =>
                    updateStatus({
                      id: schedule.id,
                      status: "completed",
                    })
                  }
                />
              </Modal.Window>

              <Modal.Window name="cancelled" size="sm">
                <ConfirmStatusAction
                  title="Cancel schedule"
                  message="Are you sure you want to cancel this schedule?"
                  confirmLabel="Cancel Schedule"
                  confirmVariation="danger"
                  disabled={isUpdating}
                  onConfirm={() =>
                    updateStatus({
                      id: schedule.id,
                      status: "cancelled",
                    })
                  }
                />
              </Modal.Window>

            </Menus>
          </Modal>
        </div>
      </div>

      <p className="mt-[0.6rem] text-[1.3rem] text-forest/70">
        Class:{" "}
        {schedule.classes
          ? `${schedule.classes.class_code} - ${schedule.classes.class_name}`
          : "No class"}
      </p>

      {schedule.location && (
        <p className="mt-[0.2rem] text-[1.3rem] text-forest/55">
          Location: {schedule.location}
        </p>
      )}

      {schedule.lesson_summary && (
        <p className="mt-[0.6rem] text-[1.3rem] text-forest/55">
          Taught: {schedule.lesson_summary}
        </p>
      )}

      {schedule.rescheduled_from_id && (
        <p className="mt-[0.2rem] text-[1.2rem] font-semibold text-moss">Make-up session</p>
      )}

      {schedule.note && (
        <p className="mt-[0.6rem] text-[1.3rem] text-forest/45">
          Note: {schedule.note}
        </p>
      )}

      <span   className={`mt-[1rem] inline-block rounded-full px-[1rem] py-[0.3rem] text-[1.1rem] font-semibold capitalize ${statusStyles[schedule.status || "scheduled"]}`}>
        {schedule.status || "scheduled"}
      </span>
    </div>
  );
}
