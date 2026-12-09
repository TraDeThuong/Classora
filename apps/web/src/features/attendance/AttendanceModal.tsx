import { useState } from "react";
import { ATTENDANCE_STATUSES, type AttendanceStatus } from "@classora/shared/constants";
import Button from "../../components/Button";
import ErrorMessage from "../../components/ErrorMessage";
import Spinner from "../../components/Spinner";
import { getStudentAvatar } from "../../utils/getStudentAvatar";
import type { SessionAttendance } from "../../types/attendance";
import { attendanceConfig, todayLocalIso } from "./attendanceConfig";
import { useSaveAttendance, useSessionAttendance } from "./useAttendance";

interface AttendanceModalProps {
  sessionId: number;
  onCloseModal?: () => void;
}

export default function AttendanceModal({ sessionId, onCloseModal }: AttendanceModalProps) {
  const { data, isLoading, error } = useSessionAttendance(sessionId);

  if (isLoading) {
    return (
      <div className="flex min-h-60 items-center justify-center">
        <Spinner />
      </div>
    );
  }
  if (error || !data) return <ErrorMessage message="Attendance could not be loaded." />;

  // Remount the form when fresh data arrives so it starts from the saved marks.
  return <AttendanceForm key={JSON.stringify(data.records)} data={data} onDone={onCloseModal} />;
}

function AttendanceForm({ data, onDone }: { data: SessionAttendance; onDone?: () => void }) {
  const { saveAttendance, isSaving } = useSaveAttendance();
  const { session, records } = data;

  const [summary, setSummary] = useState(session.lesson_summary ?? "");
  const [marks, setMarks] = useState<Record<number, { status: AttendanceStatus | null; comment: string }>>(
    () =>
      Object.fromEntries(
        records.map((r) => [r.student_id, { status: r.status, comment: r.comment ?? "" }]),
      ),
  );

  const isFuture = session.teaching_date > todayLocalIso();
  const isCancelled = session.status === "cancelled";
  const unmarked = records.filter((r) => !marks[r.student_id]?.status).length;

  function setStatus(studentId: number, status: AttendanceStatus) {
    setMarks((prev) => ({ ...prev, [studentId]: { ...prev[studentId]!, status } }));
  }

  function markAllPresent() {
    setMarks((prev) =>
      Object.fromEntries(
        Object.entries(prev).map(([id, mark]) => [id, { ...mark, status: mark.status ?? "present" }]),
      ),
    );
  }

  function handleSave() {
    saveAttendance(
      {
        sessionId: session.id,
        lesson_summary: summary.trim() || null,
        records: Object.entries(marks)
          .filter(([, mark]) => mark.status)
          .map(([id, mark]) => ({
            student_id: Number(id),
            status: mark.status!,
            comment: mark.comment.trim() || null,
          })),
      },
      { onSuccess: () => onDone?.() },
    );
  }

  return (
    <div className="flex flex-col gap-5 text-white">
      <div className="pr-12">
        <p className="text-[1.2rem] uppercase tracking-wide text-white/50">Attendance</p>
        <h2 className="text-[2rem] font-bold">{session.title}</h2>
        <p className="text-[1.3rem] text-white/70">
          {session.class_name} · {new Date(`${session.teaching_date}T00:00`).toLocaleDateString("vi-VN")} ·{" "}
          {session.start_time.slice(0, 5)}–{session.end_time.slice(0, 5)}
        </p>
      </div>

      {isCancelled && <p className="rounded-xl bg-red-400/20 p-3 text-red-100">This session was cancelled.</p>}
      {isFuture && (
        <p className="rounded-xl bg-amber-400/20 p-3 text-amber-100">
          Attendance can be taken on the day of the session.
        </p>
      )}

      {records.length === 0 ? (
        <p className="text-white/60">This class has no students yet.</p>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <p className="text-[1.3rem] text-white/60">
              {records.length} students{unmarked ? ` · ${unmarked} not marked` : ""}
            </p>
            <button
              type="button"
              onClick={markAllPresent}
              className="rounded-lg border border-white/20 px-3 py-1.5 text-[1.2rem] hover:bg-white/10"
            >
              Mark the rest present
            </button>
          </div>

          <ul className="flex flex-col gap-3">
            {records.map((r) => {
              const mark = marks[r.student_id]!;
              return (
                <li key={r.student_id} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={getStudentAvatar(r.avatar_url, r.student_id)}
                        alt=""
                        className="h-10 w-10 rounded-full object-cover"
                      />
                      <div>
                        <p className="text-[1.4rem] font-semibold">{r.full_name}</p>
                        <p className="text-[1.1rem] text-white/50">{r.email}</p>
                      </div>
                    </div>
                    <div className="flex gap-1.5" role="radiogroup" aria-label={`Attendance for ${r.full_name}`}>
                      {ATTENDANCE_STATUSES.map((status) => {
                        const active = mark.status === status;
                        return (
                          <button
                            key={status}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setStatus(r.student_id, status)}
                            className={`rounded-lg border px-3 py-1.5 text-[1.2rem] font-medium transition ${
                              active ? attendanceConfig[status].className : "border-white/15 text-white/60 hover:bg-white/10"
                            }`}
                          >
                            {attendanceConfig[status].label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <input
                    value={mark.comment}
                    onChange={(e) =>
                      setMarks((prev) => ({ ...prev, [r.student_id]: { ...mark, comment: e.target.value } }))
                    }
                    placeholder="Comment for this student (optional)"
                    className="mt-3 w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[1.3rem] outline-none placeholder:text-white/30 focus:border-brand-200"
                  />
                </li>
              );
            })}
          </ul>
        </>
      )}

      <label className="flex flex-col gap-2">
        <span className="text-[1.3rem] text-white/70">What was taught (shown to students)</span>
        <textarea
          rows={3}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[1.3rem] outline-none focus:border-brand-200"
        />
      </label>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={isSaving || isFuture || isCancelled}>
          {isSaving ? "Saving…" : "Save attendance"}
        </Button>
      </div>
    </div>
  );
}
