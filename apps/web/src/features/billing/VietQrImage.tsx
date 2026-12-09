import { useState } from "react";
import { buildVietQrUrl, formatVnd } from "@classora/shared/vietqr";
import { bankName } from "./billingText";

interface Props {
  bin: string | null;
  accountNo: string | null;
  accountName: string | null;
  amount?: number;
  note?: string;
  /** Text colors for light backgrounds (student portal). */
  light?: boolean;
}

/** Scannable VietQR with amount and transfer note filled in. */
export default function VietQrImage({ bin, accountNo, accountName, amount, note, light = false }: Props) {
  const [failed, setFailed] = useState(false);
  const strong = light ? "text-brand-300" : "text-white/80";
  const muted = light ? "text-brand-300/70" : "text-white/60";
  if (!bin || !accountNo) {
    return <p className={`text-[1.3rem] ${muted}`}>No bank account set up for QR payments.</p>;
  }
  const url = buildVietQrUrl({ bin, accountNo, accountName, amount, addInfo: note });

  return (
    <div className="flex flex-col items-center gap-2 text-center">
      {failed ? (
        <p className={`text-[1.3rem] ${muted}`}>QR image could not be loaded. Use the details below.</p>
      ) : (
        <img
          src={url}
          alt={`VietQR: ${bankName(bin) ?? bin} ${accountNo}${amount ? `, ${formatVnd(amount)}` : ""}`}
          className="w-56 rounded-xl bg-white p-2"
          onError={() => setFailed(true)}
        />
      )}
      <p className={`text-[1.2rem] ${strong}`}>
        {bankName(bin) ?? bin} · {accountNo}
        {accountName ? ` · ${accountName}` : ""}
      </p>
      {note && <p className={`text-[1.2rem] ${muted}`}>Transfer note: <b>{note}</b></p>}
    </div>
  );
}
