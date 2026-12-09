import { and, eq, isNull, or } from "drizzle-orm";
import { Hono } from "hono";
import { ERRORS, claimRoleSchema, type UserRole } from "@classora/shared";
import { db } from "../db";
import { authUsers, students, teachers } from "../db/schema";
import { forbidden, isUniqueViolation, parseJson } from "../lib/http";
import { findStudentByUserId, findTeacherByUserId, requireUser } from "../middleware/auth";
import type { AppEnv } from "../types";
import { isGoogleEnabled } from "../env";

const conflictMessage: Record<UserRole, string> = {
  teacher: ERRORS.studentInTeacherPortal,
  student: ERRORS.teacherInStudentPortal,
};

export const accountRoutes = new Hono<AppEnv>()
  /**
   * Give the logged-in account a role and create its profile. Called right
   * after sign-up, Google sign-in, or a first login on a portal. Idempotent,
   * and an account can never switch to the other role.
   */
  .post("/claim-role", requireUser, async (c) => {
    const user = c.get("user")!;
    const { role, fullName } = await parseJson(c, claimRoleSchema);

    const [current] = await db
      .select({ role: authUsers.role })
      .from(authUsers)
      .where(eq(authUsers.id, user.id));

    if (current?.role && current.role !== role) throw forbidden(conflictMessage[role]);

    const existing =
      role === "teacher" ? await findTeacherByUserId(user.id) : await findStudentByUserId(user.id);
    if (existing) return c.json(existing);

    const profile = {
      user_id: user.id,
      full_name: fullName || user.name || user.email,
      email: user.email.toLowerCase(),
      avatar_url: user.image ?? null,
    };

    try {
      const created = await db.transaction(async (tx) => {
        // Taking the role and creating the profile happen together, guarded
        // by "role is still empty or already ours" so two tabs cannot race.
        const claimed = await tx
          .update(authUsers)
          .set({ role, updatedAt: new Date() })
          .where(
            and(eq(authUsers.id, user.id), or(isNull(authUsers.role), eq(authUsers.role, role))),
          )
          .returning({ role: authUsers.role });
        if (claimed.length === 0) throw forbidden(conflictMessage[role]);

        const [otherRole] =
          role === "teacher"
            ? await tx.select({ id: students.id }).from(students).where(eq(students.user_id, user.id))
            : await tx.select({ id: teachers.id }).from(teachers).where(eq(teachers.user_id, user.id));
        if (otherRole) throw forbidden(conflictMessage[role]);

        const [row] =
          role === "teacher"
            ? await tx.insert(teachers).values(profile).returning()
            : await tx.insert(students).values(profile).returning();
        return row;
      });

      return c.json(created, 201);
    } catch (error) {
      // A parallel request created the profile first: return that one.
      if (isUniqueViolation(error)) {
        const profileRow =
          role === "teacher" ? await findTeacherByUserId(user.id) : await findStudentByUserId(user.id);
        if (profileRow) return c.json(profileRow);
      }
      throw error;
    }
  })

  .get("/config", (c) => c.json({ googleEnabled: isGoogleEnabled }));
