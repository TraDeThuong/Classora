import { randomInt } from "node:crypto";
import type { ClassRow } from "../db/schema";
import { todayIso } from "./dates";

/** Status follows the class dates unless a teacher archived it. Same rules as before. */
export function computeClassStatus(
  classData: Pick<ClassRow, "status" | "start_date" | "end_date">,
  today = todayIso(),
): ClassRow["status"] {
  if (classData.status === "archived") return "archived";
  if (today < classData.start_date) return "inactive";
  if (today > classData.end_date) return "completed";
  return "active";
}

// No 0/O/1/I so codes are easy to read aloud and type.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateClassCode() {
  let code = "";
  for (let i = 0; i < 6; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `CLS-${code}`;
}
