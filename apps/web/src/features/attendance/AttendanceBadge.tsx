import type { AttendanceStatus } from "@classora/shared/constants";
import { attendanceConfig } from "./attendanceConfig";

export default function AttendanceBadge({ status }: { status: AttendanceStatus }) {
  const config = attendanceConfig[status];
  return (
    <span className={`inline-block rounded-full border px-3 py-1 text-[1.1rem] font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}
