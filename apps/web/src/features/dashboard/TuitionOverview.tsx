import { useState } from "react";
import { formatVnd } from "@classora/shared/vietqr";
import { useInvoices, useRevenue } from "../billing/useBilling";
import DashCard, { DashSkeleton } from "./DashCard";

const compact = new Intl.NumberFormat("vi-VN", {
  notation: "compact",
  maximumFractionDigits: 1,
});

function periodOf(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export default function TuitionOverview() {
  const now = new Date();
  const year = now.getFullYear();
  const { revenue: thisYear, isLoading: l1 } = useRevenue(year);
  const { revenue: lastYear, isLoading: l2 } = useRevenue(year - 1);
  const { invoices: unpaid, isLoading: l3 } = useInvoices({ status: "unpaid" });
  const { invoices: partial, isLoading: l4 } = useInvoices({ status: "partial" });
  const [hovered, setHovered] = useState<number | null>(null);

  const isLoading = l1 || l2 || l3 || l4;

  // 6 tháng gần nhất, tháng không có hoá đơn = 0
  const byPeriod = new Map([...lastYear, ...thisYear].map((r) => [r.period, r]));
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(year, now.getMonth() - 5 + i, 1);
    const period = periodOf(d);
    const row = byPeriod.get(period);
    return {
      period,
      label: d.toLocaleDateString("en-US", { month: "short" }),
      billed: row?.billed ?? 0,
      collected: row?.collected ?? 0,
    };
  });

  // Tháng hiện tại chưa lập hoá đơn → hiển thị tháng gần nhất có hoá đơn
  const currentIndex = (() => {
    for (let i = months.length - 1; i >= 0; i--) if (months[i].billed > 0) return i;
    return months.length - 1;
  })();
  const current = months[currentIndex];
  const currentYear = current.period.slice(0, 4);
  const isThisMonth = currentIndex === months.length - 1;
  const rate = current.billed ? Math.round((current.collected / current.billed) * 100) : 0;
  const outstandingInvoices = [...unpaid, ...partial];
  const outstanding = outstandingInvoices.reduce(
    (sum, inv) => sum + Math.max(inv.amount - inv.paid_amount, 0),
    0,
  );
  const max = Math.max(...months.map((m) => m.billed), 1);
  const focus = hovered !== null ? months[hovered] : null;

  return (
    <DashCard
      eyebrow="Tuition"
      title={`${current.label} ${currentYear}`}
      link={{ to: "/teacher/tuition", label: "Manage" }}
      delay={340}
    >
      {isLoading ? (
        <DashSkeleton rows={4} />
      ) : (
        <>
          {/* Headline numbers */}
          <div className="grid grid-cols-2 gap-[1.2rem]">
            <div className="rounded-[1.6rem] bg-forest p-[1.6rem] text-cream">
              <p className="text-[1.2rem] text-cream/60">
                Collected {isThisMonth ? "this month" : `in ${current.label}`}
              </p>
              <p className="mt-[0.6rem] truncate text-[2.2rem] font-bold tracking-[-0.02em] tabular-nums sm:text-[2.6rem]">
                {formatVnd(current.collected)}
              </p>
              <p className="mt-[0.2rem] truncate text-[1.2rem] text-cream/50 tabular-nums">
                of {formatVnd(current.billed)} billed
              </p>
            </div>
            <div className="rounded-[1.6rem] border border-forest/10 p-[1.6rem]">
              <p className="text-[1.2rem] text-forest/55">Outstanding</p>
              <p className="mt-[0.6rem] truncate text-[2.2rem] font-bold tracking-[-0.02em] text-forest tabular-nums sm:text-[2.6rem]">
                {formatVnd(outstanding)}
              </p>
              <p className="mt-[0.2rem] text-[1.2rem] text-forest/50">
                {outstandingInvoices.length} invoice{outstandingInvoices.length === 1 ? "" : "s"} unpaid
              </p>
            </div>
          </div>

          {/* Collection rate meter */}
          <div className="mt-[2rem]">
            <div className="mb-[0.8rem] flex items-baseline justify-between text-[1.3rem]">
              <span className="font-semibold text-forest">Collection rate</span>
              <span className="font-semibold text-forest tabular-nums">{rate}%</span>
            </div>
            <div
              className="h-[0.8rem] overflow-hidden rounded-full bg-sage/60"
              role="meter"
              aria-valuenow={rate}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Collection rate ${current.label}`}
            >
              <div
                className="h-full rounded-full bg-moss transition-[width] duration-700"
                style={{ width: `${rate}%` }}
              />
            </div>
          </div>

          {/* 6-month chart: track = billed, fill = collected */}
          <div className="mt-[2.4rem] flex flex-1 flex-col">
            <div className="mb-[1.2rem] flex items-center justify-between gap-[1rem]">
              <p className="text-[1.3rem] font-semibold text-forest">
                {focus ? `${focus.label}: ${formatVnd(focus.collected)} / ${formatVnd(focus.billed)}` : "Last 6 months"}
              </p>
              <div className="flex shrink-0 items-center gap-[1.2rem] text-[1.1rem] text-forest/55">
                <span className="inline-flex items-center gap-[0.5rem]">
                  <span className="h-[0.8rem] w-[0.8rem] rounded-[0.2rem] bg-moss" />
                  Collected
                </span>
                <span className="inline-flex items-center gap-[0.5rem]">
                  <span className="h-[0.8rem] w-[0.8rem] rounded-[0.2rem] bg-sage" />
                  Billed
                </span>
              </div>
            </div>

            <div className="flex min-h-[14rem] flex-1 items-end gap-[1rem]" onMouseLeave={() => setHovered(null)}>
              {months.map((m, i) => {
                const billedH = (m.billed / max) * 100;
                const collectedH = m.billed ? (m.collected / m.billed) * 100 : 0;
                const dim = hovered !== null && hovered !== i;
                return (
                  <button
                    key={m.period}
                    type="button"
                    onMouseEnter={() => setHovered(i)}
                    onFocus={() => setHovered(i)}
                    onBlur={() => setHovered(null)}
                    aria-label={`${m.label}: collected ${formatVnd(m.collected)} of ${formatVnd(m.billed)}`}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-[0.6rem] outline-none"
                  >
                    <span className="text-[1.1rem] font-semibold text-forest/50 tabular-nums">
                      {m.billed ? compact.format(m.billed) : ""}
                    </span>
                    <div
                      className={`relative flex w-full max-w-[4rem] items-end overflow-hidden rounded-t-[0.4rem] bg-sage transition-opacity duration-150 ${dim ? "opacity-40" : ""}`}
                      style={{ height: `${Math.max(billedH, m.billed ? 4 : 1.5)}%` }}
                    >
                      <div
                        className="w-full rounded-t-[0.4rem] bg-moss"
                        style={{ height: `${collectedH}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-[0.8rem] flex gap-[1rem] border-t border-forest/10 pt-[0.8rem]">
              {months.map((m, i) => (
                <span
                  key={m.period}
                  className={`flex-1 text-center text-[1.1rem] font-semibold ${
                    i === currentIndex ? "text-forest" : "text-forest/40"
                  }`}
                >
                  {m.label}
                </span>
              ))}
            </div>
          </div>
        </>
      )}
    </DashCard>
  );
}
