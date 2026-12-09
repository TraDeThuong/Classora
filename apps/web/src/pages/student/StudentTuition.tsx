import { useState } from "react";
import type { InvoiceStatus } from "@classora/shared/constants";
import { formatVnd, invoiceTransferNote } from "@classora/shared/vietqr";
import Empty from "../../components/Empty";
import ErrorMessage from "../../components/ErrorMessage";
import Spinner from "../../components/Spinner";
import { describeCharge, formatPeriod } from "../../features/billing/billingText";
import { useStudentInvoices } from "../../features/billing/useBilling";
import VietQrImage from "../../features/billing/VietQrImage";

const statusStyles: Record<Exclude<InvoiceStatus, "void">, { label: string; className: string }> = {
  unpaid: { label: "Unpaid", className: "bg-red-100 text-red-700" },
  partial: { label: "Partly paid", className: "bg-amber-100 text-amber-700" },
  paid: { label: "Paid", className: "bg-emerald-100 text-emerald-700" },
};

export default function StudentTuition() {
  const { invoices, isLoading, error } = useStudentInvoices();
  const [openId, setOpenId] = useState<number | null>(null);

  if (isLoading) return <Spinner />;
  if (error) return <ErrorMessage message="Tuition could not be loaded." />;

  const outstanding = invoices.reduce((sum, i) => sum + Math.max(i.amount - i.paid_amount, 0), 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold text-brand-300">Tuition</h1>
          <p className="mt-2 text-brand-300/70">Your invoices and how to pay them.</p>
        </div>
        <div className="rounded-2xl border border-white/60 bg-white/75 px-5 py-3 text-right shadow-sm">
          <p className="text-sm font-semibold uppercase text-brand-200">Outstanding</p>
          <p className="text-3xl font-bold text-brand-300">{formatVnd(outstanding)}</p>
        </div>
      </div>

      {!invoices.length ? (
        <Empty resourceName="invoices" />
      ) : (
        <div className="space-y-4">
          {invoices.map((invoice) => {
            const status = statusStyles[invoice.status as Exclude<InvoiceStatus, "void">];
            const remaining = invoice.amount - invoice.paid_amount;
            const isOpen = openId === invoice.id;
            return (
              <article key={invoice.id} className="rounded-2xl border border-white/60 bg-white/75 p-5 shadow-sm">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div>
                    <div className="mb-2 flex flex-wrap items-center gap-3">
                      <h2 className="text-2xl font-bold text-brand-300">
                        {invoice.class_name} · {formatPeriod(invoice.period)}
                      </h2>
                      {status && (
                        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${status.className}`}>
                          {status.label}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-brand-300/70">
                      {describeCharge(invoice)}
                      {invoice.discount ? ` · discount ${formatVnd(invoice.discount)}` : ""} · Teacher:{" "}
                      {invoice.teacher_name}
                    </p>
                    {invoice.due_date && remaining > 0 && (
                      <p className="mt-1 text-sm font-semibold text-red-600">
                        Due {new Date(`${invoice.due_date}T00:00`).toLocaleDateString("vi-VN")}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-left sm:text-right">
                    <p className="text-2xl font-bold text-brand-300">{formatVnd(invoice.amount)}</p>
                    {invoice.paid_amount > 0 && (
                      <p className="text-sm text-brand-300/70">Paid {formatVnd(invoice.paid_amount)}</p>
                    )}
                    {remaining > 0 && (
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenId(isOpen ? null : invoice.id)}
                        className="mt-2 rounded-xl bg-brand-300 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-400"
                      >
                        {/* span: global CSS makes buttons inherit their parent's color */}
                        <span className="text-white">{isOpen ? "Hide QR" : `Pay ${formatVnd(remaining)}`}</span>
                      </button>
                    )}
                  </div>
                </div>
                {isOpen && (
                  <div className="mt-4 flex justify-center rounded-2xl bg-white/70 p-4">
                    <VietQrImage
                      light
                      bin={invoice.bank_bin}
                      accountNo={invoice.bank_account_no}
                      accountName={invoice.bank_account_name}
                      amount={remaining}
                      note={invoiceTransferNote(invoice.id)}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
