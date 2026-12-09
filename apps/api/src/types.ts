import type { AuthSession, AuthUser } from "./auth";
import type { StudentRow, TeacherRow } from "./db/schema";

export type AppEnv = {
  Variables: {
    user: AuthUser | null;
    session: AuthSession["session"] | null;
    teacher: TeacherRow;
    student: StudentRow;
  };
};
