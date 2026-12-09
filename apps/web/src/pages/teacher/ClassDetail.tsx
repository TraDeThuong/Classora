import { useClass } from "../../features/classes/useClass";
import FullPageLoader from "../../components/FullPageLoader";
import AddStudent from "../../features/students/AddStudent";
import { useAssignmentsByClass } from "../../features/assignments/useAssignmentsByClass";
import AssignmentsList from "../../features/assignments/AssignmentsList";
import { useStudentsByClass } from "../../features/students/useStudentsByClass";
import StudentTable from "../../features/students/StudentTable";
import { useNavigate, useParams } from "react-router-dom";
import { ClassStatus } from "../../components/ClassStatus";
import ClassInfoForm from "../../features/classes/ClassInfoForm";
import { getClassStatus } from "../../utils/getClassStatus";
import { useUpdateClassStatus } from "../../features/classes/useUpdateClassStatus";
import ErrorMessage from "../../components/ErrorMessage";
import { useState } from "react";
import RecurringSchedulePanel from "../../features/scheduleRules/RecurringSchedulePanel";
import AttendanceMatrix from "../../features/attendance/AttendanceMatrix";
import ClassTuitionSettings from "../../features/billing/ClassTuitionSettings";

const TABS = [
    { id: "overview", label: "Overview" },
    { id: "schedule", label: "Schedule" },
    { id: "attendance", label: "Attendance" },
    { id: "tuition", label: "Tuition" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default function ClassDetail() {
    const { classId } = useParams();
    const navigate = useNavigate();
    const numericClassId = Number(classId);
    const { classData, error: classError, isLoading : classLoading } = useClass(Number(classId))
    const { students, error: studentsError, isLoading: studentsLoading } =useStudentsByClass(numericClassId);
    const { assignments, error: assignmentsError, isLoading : assignmentsLoading} = useAssignmentsByClass(Number(classId));

    
    const { updateStatus, isUpdatingStatus } = useUpdateClassStatus(numericClassId);
    const [tab, setTab] = useState<TabId>("overview");

    if (classLoading || assignmentsLoading || studentsLoading) return <FullPageLoader/>
    if (classError || studentsError || assignmentsError || !classData) {
      return <ErrorMessage message="Class details could not be loaded." />;
    }

    const displayStatus = getClassStatus(classData);
    return (
        <div>
            <div className = "flex justify-between mb-10 gap-10">

                <div className="flex items-center gap-4">
                <ClassStatus status={displayStatus} />

                {displayStatus === "completed" && (
                    <button
                    disabled={isUpdatingStatus}
                    onClick={() =>
                        updateStatus({
                        id: numericClassId,
                        status: "archived",
                        })
                    }
                    className="rounded-xl border border-amber-400/30 bg-amber-500/20 px-4 py-2 font-semibold text-amber-200 transition hover:bg-amber-500/30 disabled:opacity-60"
                    >
                    Archive Class
                    </button>
                )}

                {displayStatus === "archived" && (
                    <button
                    disabled={isUpdatingStatus}
                    onClick={() =>
                        updateStatus({
                        id: numericClassId,
                        status: "inactive",
                        })
                    }
                    className="rounded-xl border border-emerald-400/30 bg-emerald-500/20 px-4 py-2 font-semibold text-emerald-200 transition hover:bg-emerald-500/30 disabled:opacity-60"
                    >
                    Restore Class
                    </button>
                )}
                </div>

                <div className = "flex gap-10">
                    <button
                        onClick={() => navigate("/teacher/classes")}
                        className="
                            rounded-xl border border-white/20
                            bg-white/10 px-4 py-2
                            text-white transition-all
                            hover:bg-white/20
                        "
                    >
                        ← Back to Classes
                    </button>

                    <AddStudent 
                        classId={numericClassId} 
                        currentStudents={students.length}
                        maxStudents={classData.max_students}/>
                </div>
            </div>
            <div role="tablist" aria-label="Class sections" className="mb-8 flex flex-wrap gap-2">
                {TABS.map((t) => (
                    <button
                        key={t.id}
                        role="tab"
                        aria-selected={tab === t.id}
                        onClick={() => setTab(t.id)}
                        className={`rounded-xl px-5 py-2.5 text-[1.4rem] font-semibold transition ${
                            tab === t.id
                                ? "bg-brand-200 text-white shadow"
                                : "border border-white/20 bg-white/10 text-white/80 hover:bg-white/20"
                        }`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {tab === "overview" && (
                <>
                    <ClassInfoForm classData={classData} />
                    <AssignmentsList assignments={assignments} />
                    <StudentTable students={students} classId={numericClassId} />
                </>
            )}
            {tab === "schedule" && <RecurringSchedulePanel classData={classData} />}
            {tab === "attendance" && <AttendanceMatrix classId={numericClassId} />}
            {tab === "tuition" && <ClassTuitionSettings classData={classData} students={students} />}
        </div>
    );
}
