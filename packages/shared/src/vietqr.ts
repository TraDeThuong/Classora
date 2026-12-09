/**
 * VietQR image URL (img.vietqr.io, no API key). Any Vietnamese banking app can
 * scan it; amount and transfer note come pre-filled.
 */
export function buildVietQrUrl({
  bin,
  accountNo,
  accountName,
  amount,
  addInfo,
}: {
  bin: string;
  accountNo: string;
  accountName?: string | null;
  amount?: number;
  addInfo?: string;
}) {
  const params: string[] = [];
  if (amount && amount > 0) params.push(`amount=${Math.round(amount)}`);
  if (addInfo) params.push(`addInfo=${encodeURIComponent(addInfo)}`);
  if (accountName) params.push(`accountName=${encodeURIComponent(accountName)}`);
  const query = params.join("&");
  return `https://img.vietqr.io/image/${encodeURIComponent(bin)}-${encodeURIComponent(accountNo)}-compact2.png${query ? `?${query}` : ""}`;
}

/** Transfer note for an invoice, short so it fits every bank's limit. */
export const invoiceTransferNote = (invoiceId: number) => `HP${invoiceId}`;

/** 150000 -> "150.000 ₫" */
export function formatVnd(amount: number) {
  return `${new Intl.NumberFormat("vi-VN").format(amount)} ₫`;
}
