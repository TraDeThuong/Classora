import { useState } from "react";
import toast from "react-hot-toast";
import { HiTrash } from "react-icons/hi2";
import { PAYMENT_METHODS, type PaymentMethod } from "@classora/shared/constants";
import { formatVnd, invoiceTransferNote } from "@classora/shared/vietqr";
import Button from "../../components/Button";
import ErrorMessage from "../../components/ErrorMessage";
import Spinner from "../../components/Spinner";
import useTeacher from "../authentication/useTeacher";
import { bankName, describeCharge, formatPeriod, reminderMessage } from "./billingText";
import InvoiceStatusBadge from "./InvoiceStatusBadge";
import {
  useDeletePayment,
  useInvoice,
  useRecordPayment,
  useUpdateInvoice,
  useVoidInvoice,
} from "./useBilling";
import VietQrImage from "./VietQrImage";

// Global CSS forces button color to inherit, so outline buttons rely on the white modal text.
const outlineButton =
  "rounded-lg border border-white/30 px-3 py-2 text-[1.2rem] font-semibold hover:bg-white/10 disabled:opacity-40";

const inputClass =
  "rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[1.3rem] text-white outline-none focus:border-brand-200";

export default function InvoiceDetail({ invoiceId }: { invoiceId: number; onCloseModal?: () => void }) {
  const { invoice, isLoading, error } = useInvoice(invoiceId);
  const { teacher } = useTeacher();
  const { pay, isPaying } = useRecordPayment();
  const { removePayment, isRemoving } = useDeletePayment();
  const { update, isUpdating } = useUpdateInvoice();
  const { voidIt, isVoiding } = useVoidInvoice();

  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("transfer");
  const [discount, setDiscount] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex min-h-60 items-center justify-center">
        <Spinner />
      </div>
    );
  }
  if (error || !invoice) return <ErrorMessage message="Invoice could not be loaded." />;

  const remaining = invoice.amount - invoice.paid_amount;
  const canPay = invoice.status !== "void" && remaining > 0;
  const amountNumber = amount === "" ? remaining : Number(amount);
  const amountValid = Number.isInteger(amountNumber) && amountNumber > 0 && amountNumber <= remaining;
  const discountValue = discount ?? String(invoice.discount);
  const note = invoiceTransferNote(invoice.id);

  async function copyReminder() {
    const text = reminderMessage(invoice!, teacher?.full_name ?? "", {
      name: bankName(teacher?.bank_bin ?? null),
      accountNo: teacher?.bank_account_no,
      accountName: teacher?.bank_account_name,
    });
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Reminder copied, paste it into Zalo or Messenger");
    } catch {
      toast.error("Could not copy, please copy it manually");
    }
  }

  return (
    <div className="grid gap-6 text-white md:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex flex-col gap-5">
        <div className="pr-12">
          <div className="flex items-center gap-3">
            <h2 className="text-[2rem] font-bold">{invoice.student_name}</h2>
            <InvoiceStatusBadge status={invoice.status} />
          </div>
          <p className="text-[1.3rem] text-white/70">
            {invoice.class_name} · {formatPeriod(invoice.period)} · #{invoice.id}
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-[1.3rem]">
          <dt className="text-white/60">Charge</dt>
          <dd>{describeCharge(invoice)}</dd>
          <dt className="text-white/60">Discount</dt>
          <dd>{formatVnd(invoice.discount)}</dd>
          <dt className="text-white/60">Total</dt>
          <dd className="font-bold">{formatVnd(invoice.amount)}</dd>
          <dt className="text-white/60">Paid</dt>
          <dd>{formatVnd(invoice.paid_amount)}</dd>
          <dt className="text-white/60">Remaining</dt>
          <dd className={remaining > 0 ? "font-bold text-amber-200" : ""}>{formatVnd(Math.max(remaining, 0))}</dd>
          {invoice.due_date && (
            <>
              <dt className="text-white/60">Due</dt>
              <dd>{new Date(`${invoice.due_date}T00:00`).toLocaleDateString("vi-VN")}</dd>
            </>
          )}
        </dl>

        {canPay && (
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!amountValid) return;
              pay({ invoiceId: invoice.id, amount: amountNumber, method }, { onSuccess: () => setAmount("") });
            }}
          >
            <label className="flex flex-col gap-1 text-[1.2rem] text-white/70">
              Amount received
              <input
                type="number"
                min={1}
                max={remaining}
                step={1000}
                placeholder={String(remaining)}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`${inputClass} w-44`}
              />
            </label>
            <label className="flex flex-col gap-1 text-[1.2rem] text-white/70">
              Method
              <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className={inputClass}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m} className="text-black">
                    {m === "cash" ? "Cash" : "Bank transfer"}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" disabled={!amountValid || isPaying}>
              {isPaying ? "Saving…" : "Record payment"}
            </Button>
          </form>
        )}

        <div>
          <h3 className="mb-2 text-[1.5rem] font-semibold">Payments</h3>
          {invoice.payments.length === 0 ? (
            <p className="text-[1.3rem] text-white/50">No payments yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {invoice.payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-[1.3rem]">
                  <span>
                    {formatVnd(p.amount)} · {p.method === "cash" ? "Cash" : "Transfer"} ·{" "}
                    {new Date(p.paid_at).toLocaleDateString("vi-VN")}
                  </span>
                  <button
                    type="button"
                    aria-label="Remove payment"
                    disabled={isRemoving}
                    onClick={() => removePayment(p.id)}
                    className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-red-200"
                  >
                    <HiTrash className="h-5 w-5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {invoice.status !== "void" && (
          <div className="flex flex-wrap items-end gap-3 border-t border-white/10 pt-4">
            <label className="flex flex-col gap-1 text-[1.2rem] text-white/70">
              Discount (VND)
              <input
                type="number"
                min={0}
                step={1000}
                value={discountValue}
                onChange={(e) => setDiscount(e.target.value)}
                className={`${inputClass} w-40`}
              />
            </label>
            <button
              type="button"
              className={outlineButton}
              disabled={isUpdating || discountValue === String(invoice.discount)}
              onClick={() => update({ id: invoice.id, discount: Number(discountValue) || 0 }, { onSuccess: () => setDiscount(null) })}
            >
              Apply discount
            </button>
            <div className="ml-auto flex gap-2">
              <button type="button" className={outlineButton} onClick={copyReminder}>
                Copy reminder
              </button>
              {invoice.paid_amount === 0 && (
                <Button variation="danger" size="small" disabled={isVoiding} onClick={() => voidIt(invoice.id)}>
                  Void
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      <aside className="flex flex-col items-center justify-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
        <p className="text-[1.3rem] font-semibold">Scan to pay</p>
        <VietQrImage
          bin={teacher?.bank_bin ?? null}
          accountNo={teacher?.bank_account_no ?? null}
          accountName={teacher?.bank_account_name ?? null}
          amount={canPay ? remaining : undefined}
          note={note}
        />
      </aside>
    </div>
  );
}
