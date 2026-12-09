import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";

type CardColor = "purple" | "teal" | "amber" | "coral" | "blue";

interface TotalItemsProps {
  totalname: string;
  total: number;
  icon: React.ReactNode;
  color?: CardColor;
  to?: string;
}

const colorConfig: Record<CardColor, { icon: string; value: string }> = {
  purple: { icon: "bg-indigo-50 text-brand-200",  value: "text-brand-300" },
  teal:   { icon: "bg-emerald-50 text-emerald-600", value: "text-brand-300" },
  amber:  { icon: "bg-amber-50 text-amber-600",     value: "text-brand-300" },
  coral:  { icon: "bg-rose-50 text-rose-500",       value: "text-brand-300" },
  blue:   { icon: "bg-sky-50 text-sky-600",         value: "text-brand-300" },
};

export default function TotalItems({
  totalname,
  total,
  icon,
  to,
  color = "purple",
  
}: TotalItemsProps) {
  const valueRef = useRef<HTMLSpanElement>(null);
  const { icon: iconClass, value: valueClass } = colorConfig[color];

  useEffect(() => {
    const el = valueRef.current;
    if (!el) return;
    const duration = 900;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      el.textContent = String(Math.round(total * ease));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [total]);

  const content = (
  <>
    <div className="flex w-full items-center justify-between">
      <span className="text-[1.3rem] font-semibold text-slate-500 sm:text-[1.4rem]">
        {totalname}
      </span>
      <div className={`flex h-11 w-11 items-center justify-center rounded-xl text-[1.8rem] ${iconClass}`}>
        {icon}
      </div>
    </div>

    <span ref={valueRef} className={`self-start text-[3.2rem] font-bold leading-none tracking-tight ${valueClass}`}>
      {total}
    </span>
  </>
);

const className = `
  flex flex-1 min-w-40 flex-col gap-5 rounded-2xl
  border border-white/60 bg-white/90 p-5 sm:p-6
  shadow-md shadow-black/10 backdrop-blur-xl
  cursor-pointer select-none
  transition-all duration-200
  hover:-translate-y-0.5 hover:bg-white hover:shadow-lg
  active:scale-[0.98]
`;

if (to) {
  return (
    <Link to={to} className={className}>
      {content}
    </Link>
  );
}

  return (
    <div className={className}>{content}</div>
  );
}