import type { Class } from "../types/classes";
import { api } from "./apiClient";

interface NewClass {
  class_name: string;
  description: string | null;
  max_students: number;
  room: string | null;
  start_date: string;
  end_date: string;
  status: "active" | "inactive" | "completed" | "archived";
  thumbnail: FileList;
  billing_type?: "per_session" | "monthly";
  fee_amount?: number;
}

export async function createClass(newClass: NewClass) {
  const imageFile = newClass.thumbnail?.[0];
  if (!imageFile) throw new Error("Thumbnail image is required");

  const form = new FormData();
  form.set("class_name", newClass.class_name);
  form.set("description", newClass.description ?? "");
  form.set("max_students", String(newClass.max_students));
  form.set("room", newClass.room ?? "");
  form.set("start_date", newClass.start_date);
  form.set("end_date", newClass.end_date);
  form.set("status", newClass.status);
  form.set("thumbnail", imageFile);
  if (newClass.billing_type) form.set("billing_type", newClass.billing_type);
  if (newClass.fee_amount !== undefined && !Number.isNaN(newClass.fee_amount)) {
    form.set("fee_amount", String(newClass.fee_amount));
  }

  return api<Class>("/teacher/classes", { method: "POST", body: form });
}

/** Statuses are recomputed from the class dates on the server. */
export async function getClasses() {
  return api<Class[]>("/teacher/classes");
}

export async function getClassByClassId(classId: number) {
  return api<Class>(`/teacher/classes/${classId}`);
}

export async function updateClass({
  id,
  newClassData,
}: {
  id: number;
  newClassData: {
    class_name: string;
    description: string | null;
    max_students: number;
    room: string | null;
    start_date: string;
    end_date: string;
  };
}) {
  return api<Class>(`/teacher/classes/${id}`, { method: "PATCH", body: newClassData });
}

export async function updateClassStatus({
  id,
  status,
}: {
  id: number;
  status: "inactive" | "archived";
}) {
  return api<Class>(`/teacher/classes/${id}/status`, { method: "PATCH", body: { status } });
}
