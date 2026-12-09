import { ERRORS, type UserRole } from "@classora/shared/constants";
import type { Student } from "../types/students";
import type { Teacher } from "../types/teachers";
import { api, authClient } from "./apiClient";

export const STUDENT_TEACHER_ACCOUNT_ERROR = ERRORS.teacherInStudentPortal;

interface SignUpData {
  fullName: string;
  email: string;
  password: string;
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

type AuthError = { message?: string; code?: string } | null;

function throwAuthError(error: AuthError, fallback: string): never {
  if (error?.code === "INVALID_EMAIL_OR_PASSWORD") {
    // The student login hook matches on this exact text.
    throw new Error("Invalid login credentials");
  }
  throw new Error(error?.message || fallback);
}

/** Give the logged-in account its role and profile (idempotent). */
function claimRole<T>(role: UserRole, fullName?: string) {
  return api<T>("/account/claim-role", { method: "POST", body: { role, fullName } });
}

async function startGoogleSignIn(callbackURL: string, errorCallbackURL: string) {
  const config = await api<{ googleEnabled: boolean }>("/account/config");
  if (!config.googleEnabled) {
    throw new Error(
      "Google sign-in is not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to apps/api/.env",
    );
  }

  // Redirects the browser to Google; we come back on callbackURL.
  const { error } = await authClient.signIn.social({
    provider: "google",
    callbackURL,
    errorCallbackURL,
  });
  if (error) throwAuthError(error, "Google sign-in failed");
}

/* ---------- Teacher ---------- */

export async function signUpTeacher({ fullName, email, password }: SignUpData) {
  const { data, error } = await authClient.signUp.email({
    email: normalizeEmail(email),
    password,
    name: fullName,
  });
  if (error) throwAuthError(error, "Account could not be created");

  await claimRole<Teacher>("teacher", fullName);
  return data;
}

export async function signInWithGoogle() {
  await startGoogleSignIn("/teacher/auth/callback", "/teacher/login");
}

export const loginWithGoogle = signInWithGoogle;
export const signInWithGoogleForSignup = signInWithGoogle;

export async function createTeacherProfileFromGoogle() {
  return claimRole<Teacher>("teacher");
}

export async function login({ email, password }: { email: string; password: string }) {
  const { data, error } = await authClient.signIn.email({
    email: normalizeEmail(email),
    password,
  });
  if (error) throwAuthError(error, "Could not log in");

  // An account with no role yet becomes a teacher here. A student account
  // fails the claim; useLogin then sees no teacher and signs out.
  await claimRole<Teacher>("teacher").catch(() => undefined);
  return data;
}

export async function getCurrentTeacher() {
  return api<Teacher | null>("/teacher/me");
}

export interface UpdateTeacherProfileData {
  full_name?: string;
  avatar_url?: string;
  bio?: string;
  phone?: string;
  degree?: string;
  specialization?: string;
  bank_bin?: string;
  bank_account_no?: string;
  bank_account_name?: string;
}

export async function updateCurrentTeacherProfile(updatedData: UpdateTeacherProfileData) {
  return api<Teacher>("/teacher/profile", { method: "PATCH", body: updatedData });
}

/* ---------- Student ---------- */

export async function signUpStudent({ fullName, email, password }: SignUpData) {
  const { error } = await authClient.signUp.email({
    email: normalizeEmail(email),
    password,
    name: fullName,
  });
  if (error) throwAuthError(error, "Account could not be created");

  try {
    const student = await claimRole<Student>("student", fullName);
    return { session: true, student };
  } catch (claimError) {
    await authClient.signOut();
    throw claimError;
  }
}

export async function signInWithGoogleForStudentSignup() {
  await startGoogleSignIn("/student/auth/callback", "/student/login");
}

export async function createStudentProfileFromGoogle() {
  return claimRole<Student>("student");
}

export async function loginStudent({
  email,
  password,
}: {
  email: string;
  password: string;
}): Promise<Student> {
  const { error } = await authClient.signIn.email({
    email: normalizeEmail(email),
    password,
  });
  if (error) throwAuthError(error, "Could not log in");

  try {
    return await claimRole<Student>("student");
  } catch (studentError) {
    await authClient.signOut();
    throw studentError;
  }
}

export async function getCurrentStudent(): Promise<Student | null> {
  return api<Student | null>("/student/me");
}

/* ---------- Both ---------- */

export async function logout() {
  const { error } = await authClient.signOut();
  if (error) throwAuthError(error, "Could not log out");
}
