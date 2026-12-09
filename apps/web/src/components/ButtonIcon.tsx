import type { ReactNode } from "react";

interface ButtonIconProps {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  /** Nền phía sau nút: tối (header giáo viên) hay sáng (header học sinh). */
  tone?: "onDark" | "onLight";
  /** Chữ hiển thị cạnh icon (ẩn trên màn hình nhỏ) + dùng làm aria-label. */
  label?: string;
}

const toneClasses = {
  onDark: `
    border-white/15 bg-white/10 text-white/85
    hover:bg-white/20 hover:text-white
  `,
  onLight: `
    border-brand-200/40 bg-white/70 text-brand-300
    hover:bg-white hover:text-brand-300
  `,
};

export default function ButtonIcon({
  children,
  onClick,
  disabled = false,
  tone = "onDark",
  label,
}: ButtonIconProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`
        relative flex items-center gap-2 rounded-xl border p-2.5
        transition-all duration-200 ease-out hover:-translate-y-0.5
        active:scale-[0.94] active:translate-y-0
        focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40
        disabled:cursor-not-allowed disabled:opacity-60
        [&>svg]:h-7 [&>svg]:w-7 [&>svg]:shrink-0
        ${toneClasses[tone]}
      `}
    >
      {children}
      {label && (
        <span className="hidden pr-1 text-sm font-medium sm:inline">
          {label}
        </span>
      )}
    </button>
  );
}
