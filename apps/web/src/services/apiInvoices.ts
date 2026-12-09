import type { BillingType, InvoiceStatus, PaymentMethod } from "@classora/shared/constants";
import type { Class } from "../types/classes";
import type {
  Invoice,
  InvoiceDetail,
  InvoicePreviewLine,
  RevenueMonth,
  StudentInvoice,
} from "../types/billing";
import { api, query } from "./apiClient";

export async function updateClassBilling({
  classId,
  ...data
}: {
  classId: number;
  billing_type?: BillingType;
  fee_amount?: number;
  charge_unexcused_absence?: boolean;
}) {
  return api<Class>(`/teacher/classes/${classId}/billing`, { method: "PATCH", body: data });
}

export async function updateStudentFee({
  classId,
  studentId,
  fee_override,
}: {
  classId: number;
  studentId: number;
  fee_override: number | null;
}) {
  return api(`/teacher/classes/${classId}/students/${studentId}/fee`, {
    method: "PATCH",
    body: { fee_override },
  });
}

export async function getInvoices(filters: { period?: string; status?: InvoiceStatus | ""; class_id?: number }) {
  return api<Invoice[]>(`/teacher/invoices${query(filters)}`);
}

export async function getInvoice(id: number) {
  return api<InvoiceDetail>(`/teacher/invoices/${id}`);
}

export async function previewInvoices(classId: number, period: string) {
  return api<InvoicePreviewLine[]>(`/teacher/invoices/preview${query({ class_id: classId, period })}`);
}

export async function generateInvoices(data: { class_id: number; period: string; due_date?: string | null }) {
  return api<{ created: number; updated: number; removed: number; skipped: number }>(
    "/teacher/invoices/generate",
    { method: "POST", body: data },
  );
}

export async function updateInvoice({
  id,
  ...data
}: {
  id: number;
  discount?: number;
  note?: string | null;
  due_date?: string | null;
}) {
  return api<InvoiceDetail>(`/teacher/invoices/${id}`, { method: "PATCH", body: data });
}

export async function voidInvoice(id: number) {
  return api<InvoiceDetail>(`/teacher/invoices/${id}/void`, { method: "POST" });
}

export async function recordPayment({
  invoiceId,
  ...data
}: {
  invoiceId: number;
  amount: number;
  method: PaymentMethod;
  note?: string | null;
}) {
  return api<InvoiceDetail>(`/teacher/invoices/${invoiceId}/payments`, { method: "POST", body: data });
}

export async function deletePayment(id: number) {
  await api<void>(`/teacher/payments/${id}`, { method: "DELETE" });
}

export async function getRevenue(year: number) {
  return api<RevenueMonth[]>(`/teacher/revenue${query({ year })}`);
}

export async function getStudentInvoices() {
  return api<StudentInvoice[]>("/student/invoices");
}
