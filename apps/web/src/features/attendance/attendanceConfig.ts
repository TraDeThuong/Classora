import type { AttendanceStatus } from "@classora/shared/constants";

export const attendanceConfig: Record<
  AttendanceStatus,
  { label: string; short: string; className: string }
> = {
  present: { label: "Present", short: "P", className: "bg-emerald-600 text-white border-emerald-700" },
  late: { label: "Late", short: "L", className: "bg-amber-500 text-white border-amber-600" },
  excused: { label: "Excused", short: "E", className: "bg-sky-600 text-white border-sky-700" },
  absent: { label: "Absent", short: "A", className: "bg-red-600 text-white border-red-700" },
};

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function todayLocalIso() {
  const now = new Date();
  return `${currentMonth()}-${String(now.getDate()).padStart(2, "0")}`;
}
