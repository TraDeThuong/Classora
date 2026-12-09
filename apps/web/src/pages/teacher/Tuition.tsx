import { useState } from "react";
import { HiPlus } from "react-icons/hi2";
import { INVOICE_STATUSES, type InvoiceStatus } from "@classora/shared/constants";
import { formatVnd } from "@classora/shared/vietqr";
import Button from "../../components/Button";
import Empty from "../../components/Empty";
import ErrorMessage from "../../components/ErrorMessage";
import Modal from "../../components/Modal";
import Spinner from "../../components/Spinner";
import Table from "../../components/Table";
import { currentMonth } from "../../features/attendance/attendanceConfig";
import { describeCharge, formatPeriod } from "../../features/billing/billingText";
import GenerateInvoicesForm from "../../features/billing/GenerateInvoicesForm";
import InvoiceDetail from "../../features/billing/InvoiceDetail";
import InvoiceStatusBadge from "../../features/billing/InvoiceStatusBadge";
import { useInvoices, useRevenue } from "../../features/billing/useBilling";
import { useClasses } from "../../features/classes/useClasses";

const statusLabels: Record<InvoiceStatus, string> = {
  unpaid: "Unpaid",
  partial: "Partly paid",
  paid: "Paid",
  void: "Void",
};

function SummaryCard({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-2xl border border-white/50 bg-white/70 p-5 shadow-sm">
      <p className="text-sm font-semibold uppercase text-brand-200">{label}</p>
      <p className={`mt-2 text-3xl font-bold ${tone}`}>{formatVnd(value)}</p>
    </div>
  );
}

function RevenueBars({ year }: { year: number }) {
  const { revenue, isLoading } = useRevenue(year);
  if (isLoading || revenue.length === 0) return null;
  const max = Math.max(...revenue.map((r) => r.billed), 1);

  return (
    <section className="rounded-3xl border border-white/10 bg-white/10 p-5 text-white backdrop-blur-xl">
      <h3 className="mb-4 text-[1.6rem] font-bold">{year}: billed vs collected</h3>
      <ul className="flex flex-col gap-3">
        {revenue.map((r) => (
          <li key={r.period} className="grid grid-cols-[5rem_minmax(0,1fr)_auto] items-center gap-3 text-[1.2rem]">
            <span className="text-white/70">{formatPeriod(r.period)}</span>
            <div className="relative h-4 rounded-full bg-white/10" title={`Billed ${formatVnd(r.billed)}`}>
              <div className="absolute inset-y-0 left-0 rounded-full bg-white/30" style={{ width: `${(r.billed / max) * 100}%` }} />
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-emerald-400"
                style={{ width: `${(r.collected / max) * 100}%` }}
                title={`Collected ${formatVnd(r.collected)}`}
              />
            </div>
            <span className="text-white/80">
              {formatVnd(r.collected)} / {formatVnd(r.billed)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex gap-4 text-[1.1rem] text-white/60">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-emerald-400" /> Collected</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-white/30" /> Billed</span>
      </p>
    </section>
  );
}

export default function Tuition() {
  const [period, setPeriod] = useState(currentMonth());
  const [status, setStatus] = useState<InvoiceStatus | "">("");
  const [classId, setClassId] = useState<number | undefined>();
  const { classes = [] } = useClasses();
  const { invoices, isLoading, error } = useInvoices({ period, status, class_id: classId });

  const live = invoices.filter((i) => i.status !== "void");
  const billed = live.reduce((s, i) => s + i.amount, 0);
  const collected = live.reduce((s, i) => s + i.paid_amount, 0);

  const filterClass =
    "rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-[1.3rem] text-white outline-none focus:border-brand-200";

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            aria-label="Month"
            className={filterClass}
          />
          <select
            value={classId ?? ""}
            onChange={(e) => setClassId(e.target.value ? Number(e.target.value) : undefined)}
            aria-label="Class"
            className={filterClass}
          >
            <option value="" className="text-black">All classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id} className="text-black">{c.class_name}</option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as InvoiceStatus | "")}
            aria-label="Status"
            className={filterClass}
          >
            <option value="" className="text-black">All statuses</option>
            {INVOICE_STATUSES.map((s) => (
              <option key={s} value={s} className="text-black">{statusLabels[s]}</option>
            ))}
          </select>
        </div>

        <Modal>
          <Modal.Open opens="generate">
            <Button icon={<HiPlus />}>Create invoices</Button>
          </Modal.Open>
          <Modal.Window name="generate" size="md">
            <GenerateInvoicesForm classes={classes} period={period || currentMonth()} />
          </Modal.Window>
        </Modal>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard label="Billed" value={billed} tone="text-brand-300" />
        <SummaryCard label="Collected" value={collected} tone="text-emerald-700" />
        <SummaryCard label="Outstanding" value={billed - collected} tone="text-amber-700" />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : error ? (
        <ErrorMessage message="Invoices could not be loaded." />
      ) : invoices.length === 0 ? (
        <Empty resourceName={`invoices for ${period ? formatPeriod(period) : "this filter"}`}>
          <p className="text-[1.3rem]">Use “Create invoices” to bill a class from its attendance.</p>
        </Empty>
      ) : (
        <div className="w-full overflow-x-auto rounded-3xl">
          <div className="min-w-240">
            <Table columns="1.6fr 1.4fr 0.7fr 1.6fr 1fr 1fr 1fr 0.7fr">
              <Table.Header>
                <div>Student</div>
                <div>Class</div>
                <div>Month</div>
                <div>Charge</div>
                <div>Total</div>
                <div>Paid</div>
                <div>Status</div>
                <div />
              </Table.Header>
              <Table.Body
                data={invoices}
                render={(invoice) => (
                  <Table.Row key={invoice.id}>
                    <div className="font-semibold text-gray-800">{invoice.student_name}</div>
                    <div className="text-gray-600">{invoice.class_name}</div>
                    <div className="text-gray-600">{formatPeriod(invoice.period)}</div>
                    <div className="text-gray-500">{describeCharge(invoice)}</div>
                    <div className="font-semibold text-gray-800">{formatVnd(invoice.amount)}</div>
                    <div className="text-gray-600">{formatVnd(invoice.paid_amount)}</div>
                    <div><InvoiceStatusBadge status={invoice.status} /></div>
                    <div>
                      <Modal>
                        <Modal.Open opens="invoice">
                          <button type="button" className="rounded-lg px-3 py-1.5 font-semibold text-brand-200 hover:bg-brand-100/40">
                            Open
                          </button>
                        </Modal.Open>
                        <Modal.Window name="invoice" size="md">
                          <InvoiceDetail invoiceId={invoice.id} />
                        </Modal.Window>
                      </Modal>
                    </div>
                  </Table.Row>
                )}
              />
            </Table>
          </div>
        </div>
      )}

      <RevenueBars year={Number((period || currentMonth()).slice(0, 4))} />
    </div>
  );
}
