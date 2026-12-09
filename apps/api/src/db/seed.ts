/**
 * Fills the local database with demo data. Wipes app data first.
 * Every account uses the password below.
 */
import { sql } from "drizzle-orm";
import type { AssignmentQuestion } from "@classora/shared/types/assignments";
import { auth } from "../auth";
import { computeInvoiceLine, invoiceStatusFor } from "../lib/billing";
import { generateClassCode, computeClassStatus } from "../lib/classes";
import { todayIso } from "../lib/dates";
import { expandRule, periodRange } from "../lib/schedules";
import { db, pool } from "./index";
import { assertLocalDatabase } from "./guard";
import {
  assignments,
  attendance,
  authUsers,
  calendars,
  classStudents,
  classes,
  invoices,
  payments,
  results,
  scheduleRules,
  students,
  teachers,
} from "./schema";

export const SEED_PASSWORD = "Password123!";

assertLocalDatabase();

const DAY = 24 * 60 * 60 * 1000;
const daysFromToday = (days: number) => todayIso(new Date(Date.now() + days * DAY));
const at = (days: number, hour = 23, minute = 59) => {
  const date = new Date(Date.now() + days * DAY);
  date.setHours(hour, minute, 0, 0);
  return date;
};

async function createAccount(email: string, name: string, role: "teacher" | "student") {
  const { user } = await auth.api.signUpEmail({
    body: { email, password: SEED_PASSWORD, name },
  });
  await db.update(authUsers).set({ role }).where(sql`${authUsers.id} = ${user.id}`);
  return user;
}

async function seed() {
  console.log("… wiping existing data");
  await db.execute(sql`
    TRUNCATE auth_users, auth_sessions, auth_accounts, auth_verifications,
             teachers, students, classes, class_students, assignments, results, calendars,
             schedule_rules, attendance, invoices, payments
    RESTART IDENTITY CASCADE
  `);

  console.log("… creating accounts");
  const teacherUser = await createAccount("teacher@classora.dev", "Nguyễn Minh Anh", "teacher");
  const otherTeacherUser = await createAccount("teacher2@classora.dev", "Trần Quốc Bảo", "teacher");

  const [teacher, otherTeacher] = await db
    .insert(teachers)
    .values([
      {
        user_id: teacherUser.id,
        full_name: "Nguyễn Minh Anh",
        email: "teacher@classora.dev",
        degree: "M.Sc. Computer Science",
        specialization: "Web Development",
        bio: "Teaching programming for 8 years.",
        phone: "0901 234 567",
        // Demo bank details so VietQR codes render (not a real account).
        bank_bin: "970436",
        bank_account_no: "0123456789",
        bank_account_name: "NGUYEN MINH ANH",
      },
      {
        user_id: otherTeacherUser.id,
        full_name: "Trần Quốc Bảo",
        email: "teacher2@classora.dev",
        specialization: "Mathematics",
      },
    ])
    .returning();

  const studentSeeds = [
    ["student1@classora.dev", "Lê Thu Hà", "2008-03-14"],
    ["student2@classora.dev", "Phạm Gia Huy", "2008-07-02"],
    ["student3@classora.dev", "Võ Ngọc Lan", "2007-11-21"],
    ["student4@classora.dev", "Đặng Khánh Linh", "2008-01-09"],
    ["student5@classora.dev", "Bùi Đức Nam", "2007-09-30"],
    ["student6@classora.dev", "Hoàng Mai Phương", "2008-05-17"],
  ] as const;

  const studentRows: (typeof students.$inferSelect)[] = [];
  for (const [email, name, dob] of studentSeeds) {
    const user = await createAccount(email, name, "student");
    const [row] = await db
      .insert(students)
      .values({ user_id: user.id, full_name: name, email, date_of_birth: dob })
      .returning();
    studentRows.push(row!);
  }

  console.log("… creating classes");
  const classSeeds = [
    {
      teacher_id: teacher!.id,
      class_name: "ReactJS Fundamentals",
      description: "Components, hooks, routing and data fetching with React.",
      max_students: 30,
      room: "A101",
      thumbnail: "/thumbnails/seed-react.svg",
      start_date: daysFromToday(-30),
      end_date: daysFromToday(60),
    },
    {
      teacher_id: teacher!.id,
      class_name: "TypeScript in Practice",
      description: "Types, generics and safer refactoring.",
      max_students: 25,
      room: "B204",
      thumbnail: "/thumbnails/seed-typescript.svg",
      start_date: daysFromToday(-10),
      end_date: daysFromToday(80),
    },
    {
      teacher_id: teacher!.id,
      class_name: "Node.js Backend",
      description: "REST APIs, databases and authentication.",
      max_students: 20,
      room: "Lab 3",
      thumbnail: "/thumbnails/seed-node.svg",
      start_date: daysFromToday(14),
      end_date: daysFromToday(100),
    },
    {
      teacher_id: otherTeacher!.id,
      class_name: "Algebra 10",
      description: "Another teacher's class: teacher@classora.dev must not see it.",
      max_students: 40,
      room: "C12",
      thumbnail: "/thumbnails/seed-math.svg",
      start_date: daysFromToday(-20),
      end_date: daysFromToday(70),
    },
  ];

  const classRows = await db
    .insert(classes)
    .values(
      classSeeds.map((item) => ({
        ...item,
        class_code: generateClassCode(),
        status: computeClassStatus({ ...item, status: "active" }),
      })),
    )
    .returning();
  const [react, typescript, , algebra] = classRows;

  console.log("… enrolling students");
  const enroll = (classId: number, studentIndexes: number[], daysAgo: number) =>
    studentIndexes.map((index, offset) => ({
      class_id: classId,
      student_id: studentRows[index]!.id,
      created_at: at(-daysAgo + offset, 9, 0),
    }));

  await db
    .insert(classStudents)
    .values([
      ...enroll(react!.id, [0, 1, 2, 3, 4], 20),
      ...enroll(typescript!.id, [0, 2, 5], 8),
      ...enroll(algebra!.id, [1, 5], 15),
    ]);

  console.log("… creating assignments");
  const mcq = (
    id: string,
    order: number,
    questionText: string,
    options: string[],
    correctAnswer: number,
    points = 2,
  ): AssignmentQuestion => ({ id, order, type: "mcq", questionText, points, options, correctAnswer });
  const essay = (id: string, order: number, questionText: string, points: number): AssignmentQuestion => ({
    id,
    order,
    type: "essay",
    questionText,
    points,
  });

  const [hooksQuiz, componentEssay, , tsQuiz] = await db
    .insert(assignments)
    .values([
      {
        class_id: react!.id,
        teacher_id: teacher!.id,
        title: "React Hooks Quiz",
        description: "Five quick questions about useState and useEffect.",
        type: "mcq",
        total_score: 10,
        due_date: at(5),
        allow_late_submit: false,
        published_at: at(-3, 8, 0),
        status: "published",
        questions: [
          mcq("q1", 1, "Which hook stores local component state?", ["useEffect", "useState", "useMemo", "useRef"], 1),
          mcq("q2", 2, "When does an effect with [] dependencies run?", ["Every render", "Never", "After the first render", "Before render"], 2),
          mcq("q3", 3, "Which hook keeps a value without re-rendering?", ["useRef", "useState", "useReducer", "useContext"], 0),
          mcq("q4", 4, "What should a list item have?", ["An id prop", "A key prop", "A ref", "A name"], 1),
          mcq("q5", 5, "Which hook memoizes a computed value?", ["useCallback", "useMemo", "useId", "useEffect"], 1),
        ],
      },
      {
        class_id: react!.id,
        teacher_id: teacher!.id,
        title: "Component Design Essay",
        description: "Explain how you would split a dashboard page into components.",
        type: "mixed",
        total_score: 10,
        due_date: at(-2),
        allow_late_submit: true,
        published_at: at(-10, 8, 0),
        status: "published",
        questions: [
          mcq("q1", 1, "Props flow in which direction?", ["Child to parent", "Parent to child", "Both", "Neither"], 1, 2),
          essay("q2", 2, "Describe the components you would create for a teacher dashboard and why.", 8),
        ],
      },
      {
        class_id: react!.id,
        teacher_id: teacher!.id,
        title: "Routing Exercise (draft)",
        description: "Not visible to students until published.",
        type: "essay",
        total_score: 10,
        due_date: at(20),
        allow_late_submit: false,
        published_at: null,
        status: "draft",
        questions: [essay("q1", 1, "Explain nested routes in React Router.", 10)],
      },
      {
        class_id: typescript!.id,
        teacher_id: teacher!.id,
        title: "TypeScript Basics",
        description: "Types vs interfaces, unions and narrowing.",
        type: "mcq",
        total_score: 6,
        due_date: at(10),
        allow_late_submit: false,
        published_at: at(-1, 8, 0),
        status: "published",
        questions: [
          mcq("q1", 1, "Which type means 'could be anything, check before use'?", ["any", "unknown", "never", "void"], 1),
          mcq("q2", 2, "`string | number` is a…", ["Intersection", "Union", "Tuple", "Enum"], 1),
          mcq("q3", 3, "Which keyword narrows by checking a property?", ["typeof", "in", "as", "keyof"], 1),
        ],
      },
    ])
    .returning();

  console.log("… creating submissions");
  const [ha, huy, lan] = studentRows;
  await db.insert(results).values([
    {
      assignment_id: hooksQuiz!.id,
      student_id: ha!.id,
      status: "graded",
      score: 8,
      feedback: "Good work! Review useEffect dependencies.",
      submitted_at: at(-1, 20, 15),
      answers: [
        { questionId: "q1", type: "mcq", selectedOption: 1, score: 2 },
        { questionId: "q2", type: "mcq", selectedOption: 0, score: 0 },
        { questionId: "q3", type: "mcq", selectedOption: 0, score: 2 },
        { questionId: "q4", type: "mcq", selectedOption: 1, score: 2 },
        { questionId: "q5", type: "mcq", selectedOption: 1, score: 2 },
      ],
    },
    {
      assignment_id: hooksQuiz!.id,
      student_id: huy!.id,
      status: "pending",
      submitted_at: at(0, 7, 40),
      answers: [
        { questionId: "q1", type: "mcq", selectedOption: 1, score: 2 },
        { questionId: "q2", type: "mcq", selectedOption: 2, score: 2 },
        { questionId: "q3", type: "mcq", selectedOption: 1, score: 0 },
        { questionId: "q4", type: "mcq", selectedOption: 1, score: 2 },
        { questionId: "q5", type: "mcq", selectedOption: 0, score: 0 },
      ],
    },
    {
      assignment_id: componentEssay!.id,
      student_id: lan!.id,
      status: "late",
      submitted_at: at(-1, 10, 5),
      answers: [
        { questionId: "q1", type: "mcq", selectedOption: 1, score: 2 },
        {
          questionId: "q2",
          type: "essay",
          text: "I would create a Layout with Sidebar and Header, then StatCards, a Calendar and a RecentActivity list, each fetching its own data with React Query.",
        },
      ],
    },
    {
      assignment_id: tsQuiz!.id,
      student_id: ha!.id,
      status: "pending",
      submitted_at: at(0, 6, 30),
      answers: [
        { questionId: "q1", type: "mcq", selectedOption: 1, score: 2 },
        { questionId: "q2", type: "mcq", selectedOption: 1, score: 2 },
        { questionId: "q3", type: "mcq", selectedOption: 0, score: 0 },
      ],
    },
  ]);

  console.log("… creating schedules");
  const lesson = (
    classId: number,
    teacherId: number,
    day: number,
    title: string,
    start: string,
    end: string,
    location: string,
    status: "scheduled" | "completed" | "cancelled" = day < 0 ? "completed" : "scheduled",
  ) => ({
    class_id: classId,
    teacher_id: teacherId,
    title,
    teaching_date: daysFromToday(day),
    start_time: start,
    end_time: end,
    location,
    status,
  });

  await db.insert(calendars).values([
    lesson(react!.id, teacher!.id, -2, "Hooks deep dive", "08:00", "10:00", "A101"),
    lesson(react!.id, teacher!.id, 0, "React Router", "08:00", "10:00", "A101"),
    lesson(typescript!.id, teacher!.id, 0, "Generics", "14:00", "16:00", "B204"),
    lesson(react!.id, teacher!.id, 2, "Data fetching with React Query", "08:00", "10:00", "A101"),
    lesson(typescript!.id, teacher!.id, 3, "Narrowing", "14:00", "16:00", "B204"),
    lesson(react!.id, teacher!.id, 4, "Review session", "18:00", "19:30", "Online", "cancelled"),
    lesson(algebra!.id, otherTeacher!.id, 1, "Quadratic equations", "09:00", "10:30", "C12"),
  ]);

  await seedTutoring(teacher!.id, studentRows);

  console.log("\n✔ Seed complete. Log in with password:", SEED_PASSWORD);
  console.log("  Teacher:  teacher@classora.dev  (second teacher: teacher2@classora.dev)");
  console.log("  Students: student1@classora.dev … student6@classora.dev");
  console.log("  Class codes:");
  for (const row of classRows) console.log(`    ${row.class_code}  ${row.class_name}`);
}

/**
 * Two home-tutoring classes with weekly schedules, attendance for every past
 * session and last month's invoices (one paid, one partial, one unpaid).
 */
async function seedTutoring(teacherId: number, studentRows: (typeof students.$inferSelect)[]) {
  console.log("… creating tutoring classes, attendance and invoices");
  const today = todayIso();
  const [math, ielts] = await db
    .insert(classes)
    .values(
      [
        {
          teacher_id: teacherId,
          class_name: "Math 9 – Evening group",
          description: "Small group at home, preparing for the grade 10 entrance exam.",
          max_students: 6,
          room: "Home",
          start_date: daysFromToday(-60),
          end_date: daysFromToday(120),
          billing_type: "per_session" as const,
          fee_amount: 150_000,
        },
        {
          teacher_id: teacherId,
          class_name: "IELTS 1-on-1",
          description: "Private lessons, flat monthly fee.",
          max_students: 1,
          room: "Online",
          start_date: daysFromToday(-50),
          end_date: daysFromToday(130),
          billing_type: "monthly" as const,
          fee_amount: 1_200_000,
        },
      ].map((item) => ({
        ...item,
        class_code: generateClassCode(),
        status: computeClassStatus({ ...item, status: "active" }),
      })),
    )
    .returning();

  const mathStudents = [studentRows[0]!, studentRows[1]!, studentRows[3]!];
  const ieltsStudent = studentRows[5]!;
  await db.insert(classStudents).values([
    ...mathStudents.map((st, i) => ({
      class_id: math!.id,
      student_id: st.id,
      // Linh has a sibling discount.
      fee_override: i === 2 ? 120_000 : null,
      created_at: at(-55 + i, 9, 0),
    })),
    { class_id: ielts!.id, student_id: ieltsStudent.id, created_at: at(-50, 9, 0) },
  ]);

  const rules = await db
    .insert(scheduleRules)
    .values([
      ...[1, 3, 5].map((weekday) => ({
        teacher_id: teacherId,
        class_id: math!.id,
        weekday,
        title: "Math 9",
        start_time: "18:00",
        end_time: "19:30",
        location: "Home",
        valid_from: math!.start_date,
      })),
      ...[2, 4].map((weekday) => ({
        teacher_id: teacherId,
        class_id: ielts!.id,
        weekday,
        title: "IELTS Speaking & Writing",
        start_time: "19:30",
        end_time: "21:00",
        location: "Google Meet",
        valid_from: ielts!.start_date,
      })),
    ])
    .returning();

  const topics = ["Linear equations", "Quadratic functions", "Geometry: circles", "Word problems", "Mock test review"];
  for (const rule of rules) {
    const classRow = rule.class_id === math!.id ? math! : ielts!;
    const days = expandRule(rule, classRow.end_date);
    const sessions = await db
      .insert(calendars)
      .values(
        days.map((teaching_date, i) => ({
          teacher_id: teacherId,
          class_id: rule.class_id,
          rule_id: rule.id,
          title: rule.title,
          location: rule.location,
          start_time: rule.start_time,
          end_time: rule.end_time,
          teaching_date,
          status: teaching_date < today ? ("completed" as const) : ("scheduled" as const),
          lesson_summary: teaching_date < today ? topics[i % topics.length]! : null,
        })),
      )
      .returning();

    const past = sessions.filter((s) => s.teaching_date < today);
    const roster = rule.class_id === math!.id ? mathStudents : [ieltsStudent];
    const marks = past.flatMap((session, si) =>
      roster.map((st, ri) => {
        const n = (si * 3 + ri * 7 + rule.weekday) % 12;
        const status = n === 0 ? "absent" : n === 1 ? "late" : n === 2 ? "excused" : "present";
        return {
          calendar_id: session.id,
          student_id: st.id,
          status: status as "absent" | "late" | "excused" | "present",
          comment: n === 5 ? "Needs more practice at home" : null,
        };
      }),
    );
    if (marks.length) await db.insert(attendance).values(marks);
  }

  // Last month's invoices, computed with the same rules as the API.
  const first = new Date();
  first.setDate(1);
  first.setMonth(first.getMonth() - 1);
  const period = todayIso(first).slice(0, 7);
  const { from, to } = periodRange(period);

  const allMarks = await db
    .select({
      class_id: calendars.class_id,
      student_id: attendance.student_id,
      status: attendance.status,
      teaching_date: calendars.teaching_date,
    })
    .from(attendance)
    .innerJoin(calendars, sql`${calendars.id} = ${attendance.calendar_id}`);

  const lines = [
    { classRow: math!, student: mathStudents[0]!, feeOverride: null, paid: "none" },
    { classRow: math!, student: mathStudents[1]!, feeOverride: null, paid: "full" },
    { classRow: math!, student: mathStudents[2]!, feeOverride: 120_000, paid: "half" },
    { classRow: ielts!, student: ieltsStudent, feeOverride: null, paid: "full" },
  ] as const;

  for (const line of lines) {
    const statuses = allMarks
      .filter(
        (m) =>
          m.class_id === line.classRow.id &&
          m.student_id === line.student.id &&
          m.teaching_date >= from &&
          m.teaching_date <= to,
      )
      .map((m) => m.status);
    const computed = computeInvoiceLine({
      billingType: line.classRow.billing_type,
      classFee: line.classRow.fee_amount,
      feeOverride: line.feeOverride,
      attendances: statuses,
      chargeUnexcused: line.classRow.charge_unexcused_absence,
    });
    if (computed.amount === 0) continue;

    const paid =
      line.paid === "full" ? computed.amount : line.paid === "half" ? Math.round(computed.amount / 2) : 0;
    const [invoice] = await db
      .insert(invoices)
      .values({
        teacher_id: teacherId,
        class_id: line.classRow.id,
        student_id: line.student.id,
        period,
        billing_type: line.classRow.billing_type,
        sessions_count: computed.sessions_count,
        unit_price: computed.unit_price,
        amount: computed.amount,
        paid_amount: paid,
        status: invoiceStatusFor(computed.amount, paid),
        due_date: daysFromToday(5),
      })
      .returning();
    if (paid > 0) {
      await db.insert(payments).values({
        invoice_id: invoice!.id,
        amount: paid,
        method: line.paid === "full" ? "transfer" : "cash",
        paid_at: at(-3, 20, 0),
      });
    }
  }
}

try {
  await seed();
} finally {
  await pool.end();
}
