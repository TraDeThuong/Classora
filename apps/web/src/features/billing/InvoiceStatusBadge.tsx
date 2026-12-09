import type { InvoiceStatus } from "@classora/shared/constants";

const config: Record<InvoiceStatus, { label: string; className: string }> = {
  unpaid: { label: "Unpaid", className: "bg-red-50 text-red-600" },
  partial: { label: "Partly paid", className: "bg-amber-50 text-amber-700" },
  paid: { label: "Paid", className: "bg-emerald-50 text-emerald-700" },
  void: { label: "Void", className: "bg-gray-100 text-gray-500" },
};

export default function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const c = config[status];
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold sm:text-sm ${c.className}`}>
      {c.label}
    </span>
  );
}
