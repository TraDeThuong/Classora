import { useState } from "react";
import { formatVnd } from "@classora/shared/vietqr";
import type { BillingType } from "@classora/shared/constants";
import Button from "../../components/Button";
import FormInput from "../../components/FormInput";
import FormRow from "../../components/FormRow";
import FormSelect from "../../components/FormSelect";
import type { Class } from "../../types/classes";
import type { ClassStudent } from "../../types/students";
import { useUpdateClassBilling, useUpdateStudentFee } from "./useBilling";

interface Props {
  classData: Class;
  students: ClassStudent[];
}

export default function ClassTuitionSettings({ classData, students }: Props) {
  const { updateBilling, isUpdating } = useUpdateClassBilling();
  const [billingType, setBillingType] = useState<BillingType>(classData.billing_type);
  const [fee, setFee] = useState(String(classData.fee_amount));
  const [chargeAbsent, setChargeAbsent] = useState(classData.charge_unexcused_absence);

  const feeNumber = Number(fee);
  const feeValid = Number.isInteger(feeNumber) && feeNumber >= 0;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-3xl border border-white/10 bg-white/10 p-5 text-white backdrop-blur-xl">
        <h3 className="mb-4 text-[1.8rem] font-bold">Tuition for this class</h3>
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!feeValid) return;
            updateBilling({
              classId: classData.id,
              billing_type: billingType,
              fee_amount: feeNumber,
              charge_unexcused_absence: chargeAbsent,
            });
          }}
        >
          <FormRow label="How do students pay?">
            <FormSelect value={billingType} onChange={(e) => setBillingType(e.target.value as BillingType)}>
              <option value="per_session">Per session attended</option>
              <option value="monthly">Fixed monthly fee</option>
            </FormSelect>
          </FormRow>
          <FormRow
            label={billingType === "per_session" ? "Fee per session (VND)" : "Fee per month (VND)"}
            error={feeValid ? undefined : "Enter a whole amount in VND"}
          >
            <FormInput type="number" min={0} step={1000} value={fee} onChange={(e) => setFee(e.target.value)} />
          </FormRow>
          {feeValid && <p className="-mt-3 text-[1.2rem] text-white/60">{formatVnd(feeNumber)}</p>}
          {billingType === "per_session" && (
            <label className="flex items-center gap-3 text-[1.3rem]">
              <input
                type="checkbox"
                checked={chargeAbsent}
                onChange={(e) => setChargeAbsent(e.target.checked)}
                className="h-5 w-5 accent-brand-200"
              />
              Charge unexcused absences
            </label>
          )}
          <p className="text-[1.2rem] text-white/50">
            Present and late always count. Excused absences and cancelled sessions are never charged.
          </p>
          <div className="flex justify-end">
            <Button type="submit" disabled={isUpdating || !feeValid}>
              {isUpdating ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </section>

      <section className="rounded-3xl border border-white/10 bg-white/10 p-5 text-white backdrop-blur-xl">
        <h3 className="text-[1.8rem] font-bold">Per-student fee</h3>
        <p className="mb-4 text-[1.2rem] text-white/60">
          Leave empty to use the class fee. Useful for siblings, scholarships or old rates.
        </p>
        {students.length === 0 ? (
          <p className="text-white/60">No students in this class yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {students.map((s) => (
              <StudentFeeRow key={s.id} classId={classData.id} student={s} classFee={classData.fee_amount} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function StudentFeeRow({
  classId,
  student,
  classFee,
}: {
  classId: number;
  student: ClassStudent;
  classFee: number;
}) {
  const { updateFee, isUpdating } = useUpdateStudentFee(classId);
  const initial = student.fee_override == null ? "" : String(student.fee_override);
  const [value, setValue] = useState(initial);
  if (!student.students) return null;

  const parsed = value.trim() === "" ? null : Number(value);
  const valid = parsed === null || (Number.isInteger(parsed) && parsed >= 0);

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
      <div>
        <p className="text-[1.4rem] font-semibold">{student.students.full_name}</p>
        <p className="text-[1.1rem] text-white/50">
          {parsed === null ? `Class fee · ${formatVnd(classFee)}` : `Custom · ${valid ? formatVnd(parsed) : "invalid"}`}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={0}
          step={1000}
          value={value}
          placeholder="Class fee"
          aria-label={`Custom fee for ${student.students.full_name}`}
          onChange={(e) => setValue(e.target.value)}
          className="w-40 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[1.3rem] outline-none focus:border-brand-200"
        />
        <button
          type="button"
          disabled={!valid || isUpdating || value === initial}
          onClick={() => updateFee({ classId, studentId: student.student_id, fee_override: parsed })}
          className="rounded-xl border border-white/20 px-3 py-2 text-[1.2rem] hover:bg-white/10 disabled:opacity-40"
        >
          Save
        </button>
      </div>
    </li>
  );
}
