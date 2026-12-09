import type { BillingType, InvoiceStatus, PaymentMethod } from "../constants";

export interface Payment {
  id: number;
  created_at: string;
  invoice_id: number;
  amount: number;
  method: PaymentMethod;
  paid_at: string;
  note: string | null;
}

export interface Invoice {
  id: number;
  created_at: string;
  teacher_id: number;
  class_id: number;
  student_id: number;
  period: string; // YYYY-MM
  billing_type: BillingType;
  sessions_count: number;
  unit_price: number;
  discount: number;
  amount: number;
  paid_amount: number;
  status: InvoiceStatus;
  due_date: string | null;
  note: string | null;

  class_name: string;
  student_name: string;
  student_email: string;
}

export interface InvoiceDetail extends Invoice {
  payments: Payment[];
}

export interface InvoicePreviewLine {
  student_id: number;
  student_name: string;
  student_email: string;
  billing_type: BillingType;
  sessions_count: number;
  unit_price: number;
  amount: number;
  /** Invoice already saved for this period, if any. */
  existing_invoice_id: number | null;
  existing_status: InvoiceStatus | null;
  /** false when a partial/paid/void invoice blocks regeneration. */
  will_update: boolean;
}

export interface RevenueMonth {
  period: string;
  billed: number;
  collected: number;
}

/** What a student sees: their invoice plus where to transfer the money. */
export interface StudentInvoice extends Invoice {
  teacher_name: string;
  bank_bin: string | null;
  bank_account_no: string | null;
  bank_account_name: string | null;
}
