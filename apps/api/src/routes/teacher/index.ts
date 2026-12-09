import { Hono } from "hono";
import { requireTeacher } from "../../middleware/auth";
import type { AppEnv } from "../../types";
import { teacherAssignmentRoutes } from "./assignments";
import { teacherAttendanceRoutes } from "./attendance";
import { teacherBillingRoutes } from "./billing";
import { teacherClassRoutes } from "./classes";
import { teacherOtherRoutes } from "./other";
import { teacherScheduleRoutes } from "./schedules";

export const teacherRoutes = new Hono<AppEnv>()
  .use("*", requireTeacher)
  .route("/", teacherClassRoutes)
  .route("/", teacherAssignmentRoutes)
  .route("/", teacherScheduleRoutes)
  .route("/", teacherAttendanceRoutes)
  .route("/", teacherBillingRoutes)
  .route("/", teacherOtherRoutes);
