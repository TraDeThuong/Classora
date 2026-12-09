import type { IconType } from "react-icons";
import { NavLink } from "react-router-dom";

interface NavItemProps {
  to: string;
  icon: IconType;
  children: string;
}

export default function NavItem({ to, icon: Icon, children }: NavItemProps) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `relative flex items-center gap-4 rounded-xl px-6 py-3
        text-[1.7rem] font-medium transition-all duration-200
        ${
          isActive
            ? "border border-cream/10 bg-cream/[0.08] text-cream shadow-sm before:absolute before:left-0 before:top-1/2 before:h-8 before:w-1 before:-translate-y-1/2 before:rounded-full before:bg-leaf"
            : "border border-transparent text-cream/60 hover:bg-cream/[0.05] hover:text-cream"
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            className={`h-8 w-8 shrink-0 transition-colors duration-200
              ${isActive ? "text-leaf" : "text-cream/40"}`}
          />
          <span>{children}</span>
        </>
      )}
    </NavLink>
  );
}