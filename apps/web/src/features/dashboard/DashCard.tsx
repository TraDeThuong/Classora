import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { HiArrowRight } from "react-icons/hi2";

interface DashCardProps {
  eyebrow: string;
  title: ReactNode;
  action?: ReactNode;
  link?: { to: string; label: string };
  delay?: number;
  className?: string;
  children: ReactNode;
}

/** Khối nền kem dùng chung cho các phần của dashboard. */
export default function DashCard({
  eyebrow,
  title,
  action,
  link,
  delay = 0,
  className = "",
  children,
}: DashCardProps) {
  const style: CSSProperties = { animationDelay: `${delay}ms` };

  return (
    <section
      style={style}
      className={`flex min-w-0 animate-rise flex-col rounded-[2.4rem] bg-cream p-[1.6rem] sm:p-[2.4rem] lg:p-[2.8rem] ${className}`}
    >
      <div className="mb-[2rem] flex items-end justify-between gap-[1.6rem]">
        <div className="min-w-0">
          <p className="text-[1.2rem] font-semibold uppercase tracking-[0.16em] text-moss/70">
            {eyebrow}
          </p>
          <h2 className="mt-[0.4rem] text-[2rem] font-bold tracking-[-0.01em] text-forest sm:text-[2.2rem]">
            {title}
          </h2>
        </div>

        {action}
        {link && (
          <Link
            to={link.to}
            className="group inline-flex shrink-0 items-center gap-[0.6rem] text-[1.3rem] font-semibold text-moss transition-colors hover:text-forest"
          >
            {link.label}
            <HiArrowRight className="transition-transform duration-150 group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>

      {children}
    </section>
  );
}

export function DashEmpty({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center rounded-[1.6rem] border border-dashed border-forest/15 px-[1.6rem] py-[3.2rem] text-center">
      <p className="text-[1.5rem] font-semibold text-forest">{title}</p>
      <p className="mt-[0.4rem] max-w-[32rem] text-[1.3rem] text-forest/55">{text}</p>
    </div>
  );
}

export function DashSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-[1rem]">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-[5.6rem] animate-pulse rounded-[1.4rem] bg-forest/[0.05]" />
      ))}
    </div>
  );
}
