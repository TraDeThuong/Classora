import type { AttendanceStatus, BillingType, InvoiceStatus } from "@classora/shared/constants";

/** Statuses that count as a billable session. */
export function isBillable(status: AttendanceStatus, chargeUnexcused: boolean) {
  return status === "present" || status === "late" || (chargeUnexcused && status === "absent");
}

/**
 * One student's charge for one period.
 * - per_session: billable sessions × (override ?? class fee)
 * - monthly: override ?? class fee
 * Attendances should only include sessions that were not cancelled.
 */
export function computeInvoiceLine({
  billingType,
  classFee,
  feeOverride,
  attendances,
  chargeUnexcused,
  discount = 0,
}: {
  billingType: BillingType;
  classFee: number;
  feeOverride: number | null;
  attendances: AttendanceStatus[];
  chargeUnexcused: boolean;
  discount?: number;
}) {
  const unitPrice = feeOverride ?? classFee;
  const sessionsCount = attendances.filter((s) => isBillable(s, chargeUnexcused)).length;
  const gross = billingType === "per_session" ? sessionsCount * unitPrice : unitPrice;
  return {
    sessions_count: sessionsCount,
    unit_price: unitPrice,
    gross,
    amount: Math.max(0, gross - discount),
  };
}

export function invoiceStatusFor(amount: number, paid: number): Exclude<InvoiceStatus, "void"> {
  if (paid <= 0) return amount === 0 ? "paid" : "unpaid";
  return paid >= amount ? "paid" : "partial";
}
