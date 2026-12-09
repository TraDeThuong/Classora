import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/db";
import {
  createAssignment,
  createClass,
  daysFromNow,
  enroll,
  resetDb,
  signUp,
  type Client,
} from "./helpers";

afterAll(() => pool.end());

describe("what a student can see", () => {
  let teacher: Client;
  let student: Client;
  let classId: number;

  beforeEach(async () => {
    await resetDb();
    teacher = await signUp("t@test.dev", "teacher");
    student = await signUp("s@test.dev", "student");
    classId = (await createClass(teacher.profileId)).id;
    await enroll(classId, student.profileId);
  });

  it("never receives the answer key", async () => {
    const assignment = await createAssignment(teacher.profileId, classId);

    const list = await student.call("GET", "/api/student/assignments");
    const detail = await student.call("GET", `/api/student/assignments/${assignment.id}`);

    expect(JSON.stringify(list.body)).not.toContain("correctAnswer");
    expect(JSON.stringify(detail.body)).not.toContain("correctAnswer");
    expect(detail.body.questions[0].options).toEqual(["3", "4", "5"]);
  });

  it("only sees published assignments whose publish time has passed", async () => {
    await createAssignment(teacher.profileId, classId, { title: "Draft", status: "draft" });
    await createAssignment(teacher.profileId, classId, { title: "Archived", status: "archived" });
    await createAssignment(teacher.profileId, classId, { title: "Later", published_at: daysFromNow(2) });
    await createAssignment(teacher.profileId, classId, { title: "Visible", published_at: daysFromNow(-1) });

    const list = await student.call("GET", "/api/student/assignments");
    expect(list.body.map((a: { title: string }) => a.title)).toEqual(["Visible"]);
  });

  it("cannot see or submit assignments from classes they are not in", async () => {
    const otherClass = await createClass(teacher.profileId);
    const hidden = await createAssignment(teacher.profileId, otherClass.id);

    expect((await student.call("GET", `/api/student/assignments/${hidden.id}`)).status).toBe(404);
    expect(
      (await student.call("POST", `/api/student/assignments/${hidden.id}/submit`, { answers: [] })).status,
    ).toBe(404);
  });
});

describe("submitting", () => {
  let teacher: Client;
  let student: Client;
  let classId: number;

  beforeEach(async () => {
    await resetDb();
    teacher = await signUp("t@test.dev", "teacher");
    student = await signUp("s@test.dev", "student");
    classId = (await createClass(teacher.profileId)).id;
    await enroll(classId, student.profileId);
  });

  it("scores multiple choice on the server and ignores a client score", async () => {
    const assignment = await createAssignment(teacher.profileId, classId);
    const response = await student.call("POST", `/api/student/assignments/${assignment.id}/submit`, {
      answers: [
        { questionId: "q1", type: "mcq", selectedOption: 0, score: 999 },
        { questionId: "q2", type: "essay", text: "Because.", score: 999 },
      ],
    });

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("pending");
    expect(response.body.answers).toEqual([
      { questionId: "q1", type: "mcq", selectedOption: 0, score: 0 },
      { questionId: "q2", type: "essay", text: "Because." },
    ]);
  });

  it("rejects answers to questions that do not exist", async () => {
    const assignment = await createAssignment(teacher.profileId, classId);
    const response = await student.call("POST", `/api/student/assignments/${assignment.id}/submit`, {
      answers: [{ questionId: "nope", type: "mcq", selectedOption: 0 }],
    });
    expect(response.status).toBe(400);
  });

  it("closes after the due date unless late submissions are allowed", async () => {
    const closed = await createAssignment(teacher.profileId, classId, {
      due_date: daysFromNow(-1),
      allow_late_submit: false,
    });
    const lateOk = await createAssignment(teacher.profileId, classId, {
      due_date: daysFromNow(-1),
      allow_late_submit: true,
    });

    const refused = await student.call("POST", `/api/student/assignments/${closed.id}/submit`, { answers: [] });
    expect(refused.status).toBe(400);

    const late = await student.call("POST", `/api/student/assignments/${lateOk.id}/submit`, { answers: [] });
    expect(late.status).toBe(200);
    expect(late.body.status).toBe("late");
  });

  it("cannot resubmit after grading", async () => {
    const assignment = await createAssignment(teacher.profileId, classId);
    const submitted = await student.call("POST", `/api/student/assignments/${assignment.id}/submit`, {
      answers: [],
    });
    await teacher.call("PATCH", `/api/teacher/results/${submitted.body.id}/grade`, { score: 7, feedback: null });

    const again = await student.call("POST", `/api/student/assignments/${assignment.id}/submit`, { answers: [] });
    expect(again.status).toBe(400);

    const results = await student.call("GET", "/api/student/results");
    expect(results.body[0]).toMatchObject({ score: 7, student_status: "graded" });
  });
});

describe("joining a class by code", () => {
  beforeEach(resetDb);

  it("joins once, and refuses full or archived classes", async () => {
    const teacher = await signUp("t@test.dev", "teacher");
    const first = await signUp("s1@test.dev", "student");
    const second = await signUp("s2@test.dev", "student");
    const open = await createClass(teacher.profileId, { class_code: "CLS-OPEN01", max_students: 1 });
    await createClass(teacher.profileId, { class_code: "CLS-ARCH01", status: "archived" });

    const join = (client: Client, classCode: string) =>
      client.call("POST", "/api/student/classes/join", { classCode });

    expect((await join(first, "cls-open01")).status).toBe(201); // case-insensitive
    expect((await join(first, "CLS-OPEN01")).status).toBe(409);
    expect((await join(second, "CLS-OPEN01")).status).toBe(400); // full
    expect((await join(second, "CLS-ARCH01")).status).toBe(400);
    expect((await join(second, "CLS-NOPE00")).status).toBe(404);

    const classes = await first.call("GET", "/api/student/classes");
    expect(classes.body).toHaveLength(1);
    expect(classes.body[0]).toMatchObject({ class_id: open.id, teacher_name: "t" });
  });
});
