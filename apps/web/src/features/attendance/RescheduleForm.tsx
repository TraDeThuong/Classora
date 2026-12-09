import { useForm } from "react-hook-form";
import Button from "../../components/Button";
import FormInput from "../../components/FormInput";
import FormRow from "../../components/FormRow";
import type { Schedule } from "../../types/schedule";
import { useReschedule } from "./useAttendance";

interface RescheduleFormProps {
  schedule: Schedule;
  onCloseModal?: () => void;
}

interface Values {
  teaching_date: string;
  start_time: string;
  end_time: string;
}

export default function RescheduleForm({ schedule, onCloseModal }: RescheduleFormProps) {
  const { reschedule, isRescheduling } = useReschedule();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    defaultValues: {
      teaching_date: schedule.teaching_date,
      start_time: schedule.start_time.slice(0, 5),
      end_time: schedule.end_time.slice(0, 5),
    },
  });

  return (
    <form
      onSubmit={handleSubmit((values) =>
        reschedule({ id: schedule.id, ...values }, { onSuccess: () => onCloseModal?.() }),
      )}
      className="flex flex-col gap-5 text-white"
    >
      <div className="pr-12">
        <h2 className="text-[2rem] font-bold">Move session</h2>
        <p className="text-[1.3rem] text-white/60">
          The original session is marked cancelled and a make-up session is created.
        </p>
      </div>
      <FormRow label="New date" error={errors.teaching_date?.message}>
        <FormInput type="date" {...register("teaching_date", { required: "Date is required" })} />
      </FormRow>
      <div className="grid grid-cols-2 gap-4">
        <FormRow label="Start" error={errors.start_time?.message}>
          <FormInput type="time" {...register("start_time", { required: "Required" })} />
        </FormRow>
        <FormRow label="End" error={errors.end_time?.message}>
          <FormInput
            type="time"
            {...register("end_time", {
              required: "Required",
              validate: (end, values) => end > values.start_time || "End must be after start",
            })}
          />
        </FormRow>
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={isRescheduling}>
          {isRescheduling ? "Moving…" : "Move session"}
        </Button>
      </div>
    </form>
  );
}
