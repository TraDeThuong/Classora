import { useForm } from "react-hook-form";
import { HiTrash } from "react-icons/hi2";
import Button from "../../components/Button";
import ConfirmDelete from "../../components/ConfirmDelete";
import ErrorMessage from "../../components/ErrorMessage";
import FormInput from "../../components/FormInput";
import FormRow from "../../components/FormRow";
import Modal from "../../components/Modal";
import Spinner from "../../components/Spinner";
import type { Class } from "../../types/classes";
import { WEEKDAYS, todayLocalIso } from "../attendance/attendanceConfig";
import { useCreateScheduleRules, useDeleteScheduleRule, useScheduleRules } from "./useScheduleRules";

interface Values {
  title: string;
  weekdays: string[];
  start_time: string;
  end_time: string;
  location: string;
  valid_from: string;
  valid_until: string;
}

export default function RecurringSchedulePanel({ classData }: { classData: Class }) {
  const { rules, isLoading, error } = useScheduleRules(classData.id);
  const { createRules, isCreating } = useCreateScheduleRules();
  const { deleteRule, isDeleting } = useDeleteScheduleRule();

  const today = todayLocalIso();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Values>({
    defaultValues: {
      title: classData.class_name,
      weekdays: [],
      start_time: "18:00",
      end_time: "19:30",
      location: classData.room ?? "",
      valid_from: classData.start_date > today ? classData.start_date : today,
      valid_until: "",
    },
  });

  function onSubmit(values: Values) {
    createRules(
      {
        class_id: classData.id,
        weekdays: values.weekdays.map(Number),
        title: values.title,
        start_time: values.start_time,
        end_time: values.end_time,
        location: values.location || null,
        valid_from: values.valid_from,
        valid_until: values.valid_until || null,
      },
      { onSuccess: () => reset({ ...values, weekdays: [] }) },
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section className="rounded-3xl border border-white/10 bg-white/10 p-5 text-white backdrop-blur-xl">
        <h3 className="text-[1.8rem] font-bold">Weekly schedule</h3>
        <p className="mb-4 text-[1.3rem] text-white/60">
          Sessions are created automatically until {classData.end_date} (or the end date you pick).
        </p>

        {isLoading ? (
          <Spinner size="sm" />
        ) : error ? (
          <ErrorMessage message="Recurring schedules could not be loaded." />
        ) : rules.length === 0 ? (
          <p className="text-white/60">No weekly schedule yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {rules.map((rule) => (
              <li
                key={rule.id}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4"
              >
                <div>
                  <p className="text-[1.5rem] font-semibold">
                    Every {WEEKDAYS[rule.weekday]} · {rule.start_time.slice(0, 5)}–{rule.end_time.slice(0, 5)}
                  </p>
                  <p className="text-[1.2rem] text-white/60">
                    {rule.title}
                    {rule.location ? ` · ${rule.location}` : ""} · from {rule.valid_from}
                    {rule.valid_until ? ` to ${rule.valid_until}` : ""}
                  </p>
                </div>
                <Modal>
                  <Modal.Open opens="delete-rule">
                    <button
                      type="button"
                      aria-label="Remove weekly schedule"
                      className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-red-200"
                    >
                      <HiTrash className="h-6 w-6" />
                    </button>
                  </Modal.Open>
                  <Modal.Window name="delete-rule" size="sm">
                    <ConfirmDelete
                      resourceName="weekly schedule (upcoming sessions without attendance are removed, past ones are kept)"
                      disabled={isDeleting}
                      onConfirm={() => deleteRule(rule.id)}
                    />
                  </Modal.Window>
                </Modal>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-3xl border border-white/10 bg-white/10 p-5 text-white backdrop-blur-xl">
        <h3 className="mb-4 text-[1.8rem] font-bold">Add weekly sessions</h3>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
          <FormRow label="Days" error={errors.weekdays?.message}>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((day, index) => (
                <label key={day} className="cursor-pointer">
                  <input
                    type="checkbox"
                    value={index}
                    className="peer sr-only"
                    {...register("weekdays", {
                      validate: (days) => days.length > 0 || "Pick at least one day",
                    })}
                  />
                  <span className="inline-block rounded-xl border border-white/20 px-4 py-2 text-[1.3rem] transition peer-checked:border-brand-200 peer-checked:bg-brand-200/40 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-200">
                    {day}
                  </span>
                </label>
              ))}
            </div>
          </FormRow>
          <FormRow label="Title" error={errors.title?.message}>
            <FormInput {...register("title", { required: "Title is required" })} />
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
                  validate: (end, v) => end > v.start_time || "End must be after start",
                })}
              />
            </FormRow>
          </div>
          <FormRow label="Location">
            <FormInput placeholder="Home, Google Meet link…" {...register("location")} />
          </FormRow>
          <div className="grid grid-cols-2 gap-4">
            <FormRow label="From" error={errors.valid_from?.message}>
              <FormInput
                type="date"
                min={classData.start_date}
                max={classData.end_date}
                {...register("valid_from", { required: "Required" })}
              />
            </FormRow>
            <FormRow label="Until (optional)" error={errors.valid_until?.message}>
              <FormInput
                type="date"
                max={classData.end_date}
                {...register("valid_until", {
                  validate: (until, v) => !until || until >= v.valid_from || "Must be after the start",
                })}
              />
            </FormRow>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={isCreating}>
              {isCreating ? "Creating…" : "Create sessions"}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
