/** Hard cap so a typo in dates cannot create thousands of sessions. */
export const MAX_GENERATED_SESSIONS = 400;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Parse YYYY-MM-DD as a UTC midnight, independent of the server time zone. */
function parseDay(day: string) {
  return Date.parse(`${day}T00:00:00Z`);
}

function formatDay(ms: number) {
  return new Date(ms).toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday, like Date#getDay. */
export function weekdayOf(day: string) {
  return new Date(parseDay(day)).getUTCDay();
}

/**
 * Every date from max(validFrom, notBefore) to min(validUntil, classEnd)
 * that falls on the rule's weekday.
 */
export function expandRule(
  rule: { weekday: number; valid_from: string; valid_until: string | null },
  classEndDate: string,
  notBefore?: string,
): string[] {
  const from = notBefore && notBefore > rule.valid_from ? notBefore : rule.valid_from;
  const until = rule.valid_until && rule.valid_until < classEndDate ? rule.valid_until : classEndDate;
  if (until < from) return [];

  const start = parseDay(from);
  const end = parseDay(until);
  const offset = (rule.weekday - new Date(start).getUTCDay() + 7) % 7;

  const days: string[] = [];
  for (let t = start + offset * DAY_MS; t <= end; t += 7 * DAY_MS) {
    days.push(formatDay(t));
    if (days.length >= MAX_GENERATED_SESSIONS) break;
  }
  return days;
}

/** First and last day of a YYYY-MM period. */
export function periodRange(period: string) {
  const [year, month] = period.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: `${period}-01`, to: `${period}-${String(last).padStart(2, "0")}` };
}
