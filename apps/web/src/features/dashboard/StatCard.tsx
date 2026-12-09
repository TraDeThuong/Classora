import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { HiArrowUpRight } from "react-icons/hi2";

interface StatCardProps {
  label: string;
  value: number;
  hint: string;
  icon: ReactNode;
  to: string;
  delay?: number;
}

export default function StatCard({
  label,
  value,
  hint,
  icon,
  to,
  delay = 0,
}: StatCardProps) {
  const valueRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = valueRef.current;
    if (!el) return;
    const duration = 800;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 4);
      el.textContent = String(Math.round(value * ease));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <Link
      to={to}
      title={hint}
      style={{ animationDelay: `${delay}ms` }}
      className="
        group flex min-w-0 animate-rise items-center gap-[1.2rem]
        rounded-[1.6rem] border border-cream/10 px-[1.4rem] py-[1.2rem]
        transition-colors duration-200
        hover:border-leaf/40 hover:bg-cream/[0.04]
        sm:px-[1.8rem] sm:py-[1.4rem]
      "
    >
      <span className="flex h-[3.6rem] w-[3.6rem] shrink-0 items-center justify-center rounded-full bg-leaf/15 text-[1.6rem] text-leaf">
        {icon}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[1.2rem] font-medium text-cream/55 sm:text-[1.3rem]">
          {label}
        </p>
        <span
          ref={valueRef}
          className="block text-[2.2rem] font-bold leading-tight tracking-[-0.02em] text-cream tabular-nums"
        >
          {value}
        </span>
      </div>

      <HiArrowUpRight className="hidden shrink-0 text-[1.4rem] text-cream/25 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-leaf sm:block" />
    </Link>
  );
}
