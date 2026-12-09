import { useState } from "react";
import { formatVnd } from "@classora/shared/vietqr";
import Button from "../../components/Button";
import ErrorMessage from "../../components/ErrorMessage";
import FormInput from "../../components/FormInput";
import FormRow from "../../components/FormRow";
import FormSelect from "../../components/FormSelect";
import Spinner from "../../components/Spinner";
import type { Class } from "../../types/classes";
import { formatPeriod } from "./billingText";
import { useGenerateInvoices, useInvoicePreview } from "./useBilling";

interface Props {
  classes: Class[];
  period: string;
  onCloseModal?: () => void;
}

/** Pick a class, check what each student owes, then save the invoices. */
export default function GenerateInvoicesForm({ classes, period: initialPeriod, onCloseModal }: Props) {
  const [classId, setClassId] = useState<number | undefined>(classes[0]?.id);
  const [period, setPeriod] = useState(initialPeriod);
  const [dueDate, setDueDate] = useState("");
  const { lines, isLoading, error } = useInvoicePreview(classId, period);
  const { generate, isGenerating } = useGenerateInvoices();

  const total = lines.filter((l) => l.will_update).reduce((sum, l) => sum + l.amount, 0);
  const selected = classes.find((c) => c.id === classId);

  return (
    <div className="flex flex-col gap-5 text-white">
      <div className="pr-12">
        <h2 className="text-[2rem] font-bold">Create invoices</h2>
        <p className="text-[1.3rem] text-white/60">
          Amounts come from attendance and the class fee. Partly paid and paid invoices are never changed.
        </p>
      </div>

      {classes.length === 0 ? (
        <p className="text-white/60">Create a class first.</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormRow label="Class">
              <FormSelect value={classId} onChange={(e) => setClassId(Number(e.target.value))}>
                {classes.map((c) => (
                  <option key={c.id} value={c.id} className="text-black">
                    {c.class_name}
                  </option>
                ))}
              </FormSelect>
            </FormRow>
            <FormRow label="Month">
              <FormInput type="month" value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} />
            </FormRow>
            <FormRow label="Due date (optional)">
              <FormInput type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </FormRow>
          </div>

          {selected && selected.fee_amount === 0 && (
            <p className="rounded-xl bg-amber-400/20 p-3 text-[1.3rem] text-amber-100">
              This class has no fee yet. Set it in the class page, Tuition tab.
            </p>
          )}

          {isLoading ? (
            <Spinner size="sm" />
          ) : error ? (
            <ErrorMessage message="Preview could not be loaded." />
          ) : lines.length === 0 ? (
            <p className="text-white/60">No students to bill for {formatPeriod(period)}.</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full text-[1.3rem]">
                <thead className="bg-white/10 text-left text-white/70">
                  <tr>
                    <th className="p-3">Student</th>
                    <th className="p-3 text-right">Sessions</th>
                    <th className="p-3 text-right">Rate</th>
                    <th className="p-3 text-right">Amount</th>
                    <th className="p-3">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.student_id} className={`border-t border-white/10 ${l.will_update ? "" : "text-white/40"}`}>
                      <td className="p-3">{l.student_name}</td>
                      <td className="p-3 text-right">{l.billing_type === "per_session" ? l.sessions_count : "—"}</td>
                      <td className="p-3 text-right">{formatVnd(l.unit_price)}</td>
                      <td className="p-3 text-right font-semibold">{formatVnd(l.amount)}</td>
                      <td className="p-3">
                        {!l.will_update
                          ? `Kept (${l.existing_status})`
                          : l.existing_invoice_id
                            ? l.amount === 0 ? "Removed" : "Updated"
                            : l.amount === 0 ? "Skipped (nothing owed)" : "New"}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-white/20 font-bold">
                    <td className="p-3" colSpan={3}>Total to bill</td>
                    <td className="p-3 text-right">{formatVnd(total)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          <div className="flex justify-end">
            <Button
              disabled={!classId || isGenerating || lines.every((l) => !l.will_update)}
              onClick={() =>
                generate(
                  { class_id: classId!, period, due_date: dueDate || null },
                  { onSuccess: () => onCloseModal?.() },
                )
              }
            >
              {isGenerating ? "Saving…" : "Save invoices"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
