import { afterAll, beforeEach, describe, expect, it } from "vitest";
import app from "../src/app";
import { pool } from "../src/db";
import { db } from "../src/db";
import { results } from "../src/db/schema";
import {
  PNG_BYTES,
  QUESTIONS,
  call,
  createAssignment,
  createClass,
  createSchedule,
  enroll,
  isoDay,
  resetDb,
  signUp,
  type Client,
} from "./helpers";

afterAll(() => pool.end());

describe("authentication and roles", () => {
  beforeEach(resetDb);

  it("rejects anonymous requests to teacher and student routes", async () => {
    expect((await call(null, "GET", "/api/teacher/classes")).status).toBe(401);
    expect((await call(null, "GET", "/api/student/classes")).status).toBe(401);
    expect((await call(null, "GET", "/api/teacher/me")).body).toBeNull();
  });

  it("keeps one role per account", async () => {
    const teacher = await signUp("t@test.dev", "teacher");
    const claim = await teacher.call("POST", "/api/account/claim-role", { role: "student" });
    expect(claim.status).toBe(403);
    expect((await teacher.call("GET", "/api/student/classes")).status).toBe(403);
    expect((await teacher.call("GET", "/api/student/me")).body).toBeNull();

    const student = await signUp("s@test.dev", "student");
    expect((await student.call("GET", "/api/teacher/classes")).status).toBe(403);
    expect((await student.call("POST", "/api/account/claim-role", { role: "teacher" })).status).toBe(403);
  });

  it("claiming the same role twice returns the same profile", async () => {
    const user = await signUp("again@test.dev", null);
    const first = await user.call("POST", "/api/account/claim-role", { role: "student" });
    const second = await user.call("POST", "/api/account/claim-role", { role: "student" });
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.id).toBe(first.body.id);
  });
});

describe("a teacher only reaches their own data", () => {
  let alice: Client;
  let bob: Client;
  let bobClassId: number;
  let bobAssignmentId: number;
  let bobScheduleId: number;
  let bobEnrollmentId: number;
  let bobResultId: number;

  beforeEach(async () => {
    await resetDb();
    alice = await signUp("alice@test.dev", "teacher");
    bob = await signUp("bob@test.dev", "teacher");
    const student = await signUp("stu@test.dev", "student");

    const bobClass = await createClass(bob.profileId, { class_name: "Bob's class" });
    bobClassId = bobClass.id;
    await enroll(bobClassId, student.profileId);
    bobEnrollmentId = (await bob.call("GET", `/api/teacher/classes/${bobClassId}/students`)).body[0].id;

    const assignment = await createAssignment(bob.profileId, bobClassId);
    bobAssignmentId = assignment.id;
    bobScheduleId = (await createSchedule(bob.profileId, bobClassId)).id;

    const [result] = await db
      .insert(results)
      .values({ assignment_id: assignment.id, student_id: student.profileId, submitted_at: new Date() })
      .returning();
    bobResultId = result!.id;
  });

  it("does not list another teacher's records", async () => {
    for (const path of [
      "/api/teacher/classes",
      "/api/teacher/assignments",
      "/api/teacher/schedules",
      "/api/teacher/students",
      "/api/teacher/results",
      "/api/teacher/activity",
    ]) {
      const response = await alice.call("GET", path);
      expect(response.status, path).toBe(200);
      expect(response.body, path).toEqual([]);
    }
  });

  it("cannot read or change another teacher's class", async () => {
    expect((await alice.call("GET", `/api/teacher/classes/${bobClassId}`)).status).toBe(404);
    expect((await alice.call("GET", `/api/teacher/classes/${bobClassId}/students`)).status).toBe(404);
    expect(
      (await alice.call("GET", `/api/teacher/classes/${bobClassId}/student-search?email=stu`)).status,
    ).toBe(404);
    expect(
      (
        await alice.call("PATCH", `/api/teacher/classes/${bobClassId}`, {
          class_name: "Hacked",
          description: null,
          max_students: 10,
          room: null,
          start_date: isoDay(0),
          end_date: isoDay(10),
        })
      ).status,
    ).toBe(404);
    expect(
      (await alice.call("PATCH", `/api/teacher/classes/${bobClassId}/status`, { status: "archived" })).status,
    ).toBe(404);
    expect((await alice.call("POST", `/api/teacher/classes/${bobClassId}/students`, { studentId: 1 })).status).toBe(404);
    expect((await alice.call("DELETE", `/api/teacher/class-students/${bobEnrollmentId}`)).status).toBe(404);

    const stillThere = await bob.call("GET", `/api/teacher/classes/${bobClassId}`);
    expect(stillThere.body.class_name).toBe("Bob's class");
  });

  it("cannot touch another teacher's assignments, results or schedules", async () => {
    expect((await alice.call("GET", `/api/teacher/assignments/${bobAssignmentId}`)).status).toBe(404);
    expect((await alice.call("GET", `/api/teacher/assignments/${bobAssignmentId}/results`)).status).toBe(404);
    expect(
      (await alice.call("PATCH", `/api/teacher/assignments/${bobAssignmentId}/status`, { status: "archived" })).status,
    ).toBe(404);
    expect((await alice.call("DELETE", `/api/teacher/assignments/${bobAssignmentId}`)).status).toBe(404);
    expect(
      (await alice.call("PATCH", `/api/teacher/results/${bobResultId}/grade`, { score: 10, feedback: "x" })).status,
    ).toBe(404);
    expect((await alice.call("DELETE", `/api/teacher/schedules/${bobScheduleId}`)).status).toBe(404);
    expect(
      (await alice.call("PATCH", `/api/teacher/schedules/${bobScheduleId}/status`, { status: "cancelled" })).status,
    ).toBe(404);
  });

  it("cannot create assignments or schedules in another teacher's class", async () => {
    const assignment = await alice.call("POST", "/api/teacher/assignments", {
      class_id: bobClassId,
      title: "Sneaky",
      description: null,
      type: "mixed",
      total_score: 10,
      due_date: null,
      allow_late_submit: false,
      published_at: null,
      status: "draft",
      questions: QUESTIONS,
    });
    expect(assignment.status).toBe(404);

    const schedule = await alice.call("POST", "/api/teacher/schedules", {
      class_id: bobClassId,
      title: "Sneaky",
      teaching_date: isoDay(1),
      start_time: "08:00",
      end_time: "09:00",
    });
    expect(schedule.status).toBe(404);
  });
});

describe("teacher rules", () => {
  beforeEach(resetDb);

  it("refuses a grade above the total score", async () => {
    const teacher = await signUp("t@test.dev", "teacher");
    const student = await signUp("s@test.dev", "student");
    const classRow = await createClass(teacher.profileId);
    await enroll(classRow.id, student.profileId);
    const assignment = await createAssignment(teacher.profileId, classRow.id);
    const [result] = await db
      .insert(results)
      .values({ assignment_id: assignment.id, student_id: student.profileId, submitted_at: new Date() })
      .returning();

    const tooHigh = await teacher.call("PATCH", `/api/teacher/results/${result!.id}/grade`, { score: 11, feedback: "" });
    expect(tooHigh.status).toBe(400);

    const ok = await teacher.call("PATCH", `/api/teacher/results/${result!.id}/grade`, { score: 9, feedback: "Nice" });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ score: 9, feedback: "Nice", status: "graded" });
  });

  it("stops adding students to a full class", async () => {
    const teacher = await signUp("t@test.dev", "teacher");
    const first = await signUp("s1@test.dev", "student");
    const second = await signUp("s2@test.dev", "student");
    const classRow = await createClass(teacher.profileId, { max_students: 1 });

    const add = (studentId: number) =>
      teacher.call("POST", `/api/teacher/classes/${classRow.id}/students`, { studentId });
    expect((await add(first.profileId)).status).toBe(201);
    expect((await add(first.profileId)).status).toBe(400); // full before duplicate check
    expect((await add(second.profileId)).status).toBe(400);
  });

  it("will not publish an assignment past its due date", async () => {
    const teacher = await signUp("t@test.dev", "teacher");
    const classRow = await createClass(teacher.profileId);
    const assignment = await createAssignment(teacher.profileId, classRow.id, {
      status: "draft",
      due_date: new Date(Date.now() - 60_000),
    });
    const response = await teacher.call("PATCH", `/api/teacher/assignments/${assignment.id}/status`, {
      status: "published",
    });
    expect(response.status).toBe(400);
  });

  it("uploads a real image and rejects a fake one", async () => {
    const teacher = await signUp("t@test.dev", "teacher");

    const form = (file: File) => {
      const data = new FormData();
      data.set("class_name", "Uploads");
      data.set("description", "");
      data.set("max_students", "20");
      data.set("room", "");
      data.set("start_date", isoDay(0));
      data.set("end_date", isoDay(30));
      data.set("status", "active");
      data.set("thumbnail", file);
      return data;
    };

    const fake = new File(["<script>alert(1)</script>"], "evil.png", { type: "image/png" });
    expect((await teacher.call("POST", "/api/teacher/classes", form(fake))).status).toBe(415);

    const real = new File([PNG_BYTES], "ok.png", { type: "image/png" });
    const created = await teacher.call("POST", "/api/teacher/classes", form(real));
    expect(created.status).toBe(201);
    expect(created.body.class_code).toMatch(/^CLS-[A-Z0-9]{6}$/);
    expect(created.body.thumbnail).toMatch(/^\/api\/uploads\/thumbnails\/.+\.png$/);

    const served = await app.request(created.body.thumbnail);
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("image/png");

    const traversal = await app.request("/api/uploads/..%2F..%2Fpackage.json");
    expect(traversal.status).toBe(404);
  });
});
