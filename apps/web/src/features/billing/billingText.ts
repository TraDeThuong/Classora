import { VN_BANKS } from "@classora/shared/constants";
import { formatVnd, invoiceTransferNote } from "@classora/shared/vietqr";
import type { Invoice } from "../../types/billing";

/** "2026-11" -> "11/2026" */
export function formatPeriod(period: string) {
  const [year, month] = period.split("-");
  return `${month}/${year}`;
}

export function describeCharge(invoice: Pick<Invoice, "billing_type" | "sessions_count" | "unit_price">) {
  return invoice.billing_type === "per_session"
    ? `${invoice.sessions_count} sessions × ${formatVnd(invoice.unit_price)}`
    : `Monthly fee ${formatVnd(invoice.unit_price)}`;
}

/** Friendly reminder the teacher can paste into Zalo/Messenger (Vietnamese, for parents). */
export function reminderMessage(invoice: Invoice, teacherName: string, bank?: { name?: string; accountNo?: string | null; accountName?: string | null }) {
  const remaining = invoice.amount - invoice.paid_amount;
  const lines = [
    `Chào phụ huynh em ${invoice.student_name},`,
    `Học phí lớp ${invoice.class_name} tháng ${formatPeriod(invoice.period)}: ${formatVnd(invoice.amount)}` +
      (invoice.billing_type === "per_session" ? ` (${invoice.sessions_count} buổi).` : "."),
  ];
  if (invoice.paid_amount > 0) lines.push(`Đã đóng: ${formatVnd(invoice.paid_amount)}. Còn lại: ${formatVnd(remaining)}.`);
  if (bank?.accountNo) {
    lines.push(
      `Chuyển khoản: ${bank.name ?? ""} ${bank.accountNo}${bank.accountName ? ` (${bank.accountName})` : ""}, nội dung: ${invoiceTransferNote(invoice.id)}.`,
    );
  }
  if (invoice.due_date) lines.push(`Hạn đóng: ${new Date(`${invoice.due_date}T00:00`).toLocaleDateString("vi-VN")}.`);
  lines.push(`Cảm ơn phụ huynh! — ${teacherName}`);
  return lines.join("\n");
}

export function bankName(bin: string | null) {
  return VN_BANKS.find((b) => b.bin === bin)?.name;
}
