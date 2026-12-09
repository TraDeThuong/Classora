import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import type { InvoiceStatus } from "@classora/shared/constants";
import {
  deletePayment,
  generateInvoices,
  getInvoice,
  getInvoices,
  getRevenue,
  getStudentInvoices,
  previewInvoices,
  recordPayment,
  updateClassBilling,
  updateInvoice,
  updateStudentFee,
  voidInvoice,
} from "../../services/apiInvoices";

/** Anything that changes money refreshes every invoice view. */
function useInvalidateBilling() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["invoices"] });
    queryClient.invalidateQueries({ queryKey: ["invoice"] });
    queryClient.invalidateQueries({ queryKey: ["invoice-preview"] });
    queryClient.invalidateQueries({ queryKey: ["revenue"] });
  };
}

export function useInvoices(filters: { period?: string; status?: InvoiceStatus | ""; class_id?: number }) {
  const { data: invoices = [], isLoading, error } = useQuery({
    queryKey: ["invoices", filters],
    queryFn: () => getInvoices(filters),
  });
  return { invoices, isLoading, error };
}

export function useInvoice(id: number) {
  const { data: invoice, isLoading, error } = useQuery({
    queryKey: ["invoice", id],
    queryFn: () => getInvoice(id),
  });
  return { invoice, isLoading, error };
}

export function useInvoicePreview(classId: number | undefined, period: string) {
  const { data: lines = [], isLoading, error } = useQuery({
    queryKey: ["invoice-preview", classId, period],
    queryFn: () => previewInvoices(classId!, period),
    enabled: Boolean(classId),
  });
  return { lines, isLoading, error };
}

export function useRevenue(year: number) {
  const { data: revenue = [], isLoading, error } = useQuery({
    queryKey: ["revenue", year],
    queryFn: () => getRevenue(year),
  });
  return { revenue, isLoading, error };
}

export function useGenerateInvoices() {
  const invalidate = useInvalidateBilling();
  const { mutate: generate, isPending: isGenerating } = useMutation({
    mutationFn: generateInvoices,
    onSuccess: (r) => {
      toast.success(
        `Invoices: ${r.created} created, ${r.updated} updated` +
          (r.skipped ? `, ${r.skipped} already paid/partly paid kept` : ""),
      );
      invalidate();
    },
    onError: (err) => toast.error(err.message),
  });
  return { generate, isGenerating };
}

export function useRecordPayment() {
  const invalidate = useInvalidateBilling();
  const { mutate: pay, isPending: isPaying } = useMutation({
    mutationFn: recordPayment,
    onSuccess: () => {
      toast.success("Payment recorded");
      invalidate();
    },
    onError: (err) => toast.error(err.message),
  });
  return { pay, isPaying };
}

export function useDeletePayment() {
  const invalidate = useInvalidateBilling();
  const { mutate: removePayment, isPending: isRemoving } = useMutation({
    mutationFn: deletePayment,
    onSuccess: () => {
      toast.success("Payment removed");
      invalidate();
    },
    onError: (err) => toast.error(err.message),
  });
  return { removePayment, isRemoving };
}

export function useUpdateInvoice() {
  const invalidate = useInvalidateBilling();
  const { mutate: update, isPending: isUpdating } = useMutation({
    mutationFn: updateInvoice,
    onSuccess: () => {
      toast.success("Invoice updated");
      invalidate();
    },
    onError: (err) => toast.error(err.message),
  });
  return { update, isUpdating };
}

export function useVoidInvoice() {
  const invalidate = useInvalidateBilling();
  const { mutate: voidIt, isPending: isVoiding } = useMutation({
    mutationFn: voidInvoice,
    onSuccess: () => {
      toast.success("Invoice voided");
      invalidate();
    },
    onError: (err) => toast.error(err.message),
  });
  return { voidIt, isVoiding };
}

export function useUpdateClassBilling() {
  const queryClient = useQueryClient();
  const { mutate: updateBilling, isPending: isUpdating } = useMutation({
    mutationFn: updateClassBilling,
    onSuccess: (data) => {
      toast.success("Tuition settings saved");
      queryClient.setQueryData(["class", data.id], data);
      queryClient.invalidateQueries({ queryKey: ["classes"] });
      queryClient.invalidateQueries({ queryKey: ["invoice-preview"] });
    },
    onError: (err) => toast.error(err.message),
  });
  return { updateBilling, isUpdating };
}

export function useUpdateStudentFee(classId: number) {
  const queryClient = useQueryClient();
  const { mutate: updateFee, isPending: isUpdating } = useMutation({
    mutationFn: updateStudentFee,
    onSuccess: () => {
      toast.success("Student fee saved");
      queryClient.invalidateQueries({ queryKey: ["class-students", classId] });
      queryClient.invalidateQueries({ queryKey: ["invoice-preview"] });
    },
    onError: (err) => toast.error(err.message),
  });
  return { updateFee, isUpdating };
}

export function useStudentInvoices() {
  const { data: invoices = [], isLoading, error } = useQuery({
    queryKey: ["student-invoices"],
    queryFn: getStudentInvoices,
  });
  return { invoices, isLoading, error };
}
