/** Today as YYYY-MM-DD in the server's local time zone. */
export function todayIso(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isPast(value: Date | null, now = new Date()) {
  return value !== null && value.getTime() < now.getTime();
}
