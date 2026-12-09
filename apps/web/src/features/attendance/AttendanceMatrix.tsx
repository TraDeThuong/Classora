import { useState } from "react";
import ErrorMessage from "../../components/ErrorMessage";
import Modal from "../../components/Modal";
import Spinner from "../../components/Spinner";
import AttendanceModal from "./AttendanceModal";
import { attendanceConfig, currentMonth } from "./attendanceConfig";
import { useClassAttendance } from "./useAttendance";

export default function AttendanceMatrix({ classId }: { classId: number }) {
  const [month, setMonth] = useState(currentMonth());
  const { data, isLoading, error } = useClassAttendance(classId, month);

  return (
    <section className="rounded-3xl border border-white/10 bg-white/10 p-5 text-white backdrop-blur-xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[1.8rem] font-bold">Attendance</h3>
          <p className="text-[1.2rem] text-white/60">
            Click a date to take or edit attendance for that session.
          </p>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
          aria-label="Month"
          className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-[1.3rem] outline-none focus:border-brand-200"
        />
      </div>

      {isLoading ? (
        <Spinner size="sm" />
      ) : error || !data ? (
        <ErrorMessage message="Attendance could not be loaded." />
      ) : data.sessions.length === 0 ? (
        <p className="text-white/60">No sessions this month.</p>
      ) : (
        <>
          <Modal>
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0 text-[1.3rem]">
              <thead>
                <tr>
                  <th className="sticky left-0 bg-brand-500/80 p-2 text-left font-semibold">Student</th>
                  {data.sessions.map((s) => (
                    <th key={s.id} className="p-1 text-center font-medium">
                      {s.status === "cancelled" ? (
                        <span className="text-white/30 line-through" title={`${s.teaching_date} (cancelled)`}>
                          {s.teaching_date.slice(8)}
                        </span>
                      ) : (
                        <Modal.Open opens={`attendance-${s.id}`}>
                          <button
                            type="button"
                            title={`${s.teaching_date} ${s.start_time.slice(0, 5)} (${s.status})`}
                            className="rounded-lg px-2 py-1 text-white/70 hover:bg-white/10 hover:text-white"
                          >
                            {s.teaching_date.slice(8)}
                          </button>
                        </Modal.Open>
                      )}
                    </th>
                  ))}
                  <th className="p-2 text-center font-semibold">Attended</th>
                </tr>
              </thead>
              <tbody>
                {data.students.map((st) => {
                  const attended = Object.values(st.marks).filter((m) => m === "present" || m === "late").length;
                  return (
                    <tr key={st.student_id} className="border-t border-white/10">
                      <td className="sticky left-0 bg-brand-500/80 p-2 font-medium">{st.full_name}</td>
                      {data.sessions.map((s) => {
                        const mark = st.marks[s.id];
                        return (
                          <td key={s.id} className="p-1 text-center">
                            {mark ? (
                              <span
                                title={attendanceConfig[mark].label}
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border text-[1.1rem] font-bold ${attendanceConfig[mark].className}`}
                              >
                                {attendanceConfig[mark].short}
                              </span>
                            ) : (
                              <span className="text-white/20">·</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="p-2 text-center font-semibold">{attended}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {data.sessions.map((s) => (
            <Modal.Window key={s.id} name={`attendance-${s.id}`} size="md">
              <AttendanceModal sessionId={s.id} />
            </Modal.Window>
          ))}
          </Modal>
          <div className="mt-4 flex flex-wrap gap-3 text-[1.2rem] text-white/60">
            {Object.values(attendanceConfig).map((c) => (
              <span key={c.short} className="flex items-center gap-1.5">
                <span className={`inline-flex h-6 w-6 items-center justify-center rounded border text-[1rem] font-bold ${c.className}`}>
                  {c.short}
                </span>
                {c.label}
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
