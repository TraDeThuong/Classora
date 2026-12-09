import { HiAcademicCap, HiClipboardList } from "react-icons/hi";
import { FaPeopleLine } from "react-icons/fa6";
import { HiOutlineBanknotes } from "react-icons/hi2";
import { useAssignments } from "../assignments/useAssignments";
import { useClasses } from "../classes/useClasses";
import { useStudentsByTeacher } from "../students/StudentsByTeacher";
import { useInvoices } from "../billing/useBilling";
import StatCard from "./StatCard";

function StatSkeleton() {
  return (
    <div className="h-[6.4rem] animate-pulse rounded-[1.6rem] border border-cream/10" />
  );
}

export default function Total() {
  const { assignments = [], isLoading: assignmentLoading } = useAssignments();
  const { classes = [], isLoading: classesLoading } = useClasses();
  const { students = [], isLoading: studentsLoading } = useStudentsByTeacher();
  const { invoices: unpaid } = useInvoices({ status: "unpaid" });
  const { invoices: partial } = useInvoices({ status: "partial" });

  const isLoading = assignmentLoading || classesLoading || studentsLoading;
  const unpaidCount = unpaid.length + partial.length;

  const stats = [
    {
      label: "Classes",
      value: classes.length,
      hint: "Active teaching groups",
      icon: <HiAcademicCap />,
      to: "/teacher/classes",
    },
    {
      label: "Students",
      value: students.length,
      hint: "Across all your classes",
      icon: <FaPeopleLine />,
      to: "/teacher/students",
    },
    {
      label: "Assignments",
      value: assignments.length,
      hint: "Created so far",
      icon: <HiClipboardList />,
      to: "/teacher/assignments",
    },
    {
      label: "Unpaid invoices",
      value: unpaidCount,
      hint: unpaidCount ? "Waiting for payment" : "All tuition settled",
      icon: <HiOutlineBanknotes />,
      to: "/teacher/tuition",
    },
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-[1rem] lg:grid-cols-4 lg:gap-[1.6rem]">
      {isLoading
        ? stats.map((s) => <StatSkeleton key={s.label} />)
        : stats.map((stat, i) => (
            <StatCard key={stat.label} {...stat} delay={80 + i * 60} />
          ))}
    </div>
  );
}
