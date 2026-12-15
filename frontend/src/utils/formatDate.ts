// One date format for every portal: "Nov 18, 2026" and "Nov 18, 2026, 7:32 AM".
// Display only — never use these for values sent to the API or for date inputs.

type DateInput = string | number | Date | null | undefined;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
// Calendar days are often stored as UTC midnight (2026-11-04T00:00:00.000Z).
// Reading those in a Canadian/US browser would show the day before.
const UTC_MIDNIGHT = /^\d{4}-\d{2}-\d{2}T00:00:00(\.0+)?(Z|\+00:00)$/;

const toDate = (value: DateInput): { date: Date; calendarDay: boolean } | null => {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "string") {
    const text = value.trim();
    if (DATE_ONLY.test(text)) {
      const [y, m, d] = text.split("-").map(Number);
      const date = new Date(y, m - 1, d);
      return Number.isNaN(date.getTime()) ? null : { date, calendarDay: true };
    }
    if (UTC_MIDNIGHT.test(text)) {
      const utc = new Date(text);
      if (Number.isNaN(utc.getTime())) return null;
      return {
        date: new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate()),
        calendarDay: true,
      };
    }
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : { date, calendarDay: false };
};

const DATE_OPTS: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" };
const TIME_OPTS: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit", hour12: true };

/** "Nov 18, 2026" — returns "—" for empty or invalid values. */
export const formatDate = (value: DateInput): string => {
  const parsed = toDate(value);
  if (!parsed) return "—";
  return parsed.date.toLocaleDateString("en-US", DATE_OPTS);
};

/** "Nov 18, 2026, 7:32 AM" — date-only values fall back to formatDate. */
export const formatDateTime = (value: DateInput): string => {
  const parsed = toDate(value);
  if (!parsed) return "—";
  if (parsed.calendarDay) return parsed.date.toLocaleDateString("en-US", DATE_OPTS);
  return `${parsed.date.toLocaleDateString("en-US", DATE_OPTS)}, ${parsed.date.toLocaleTimeString("en-US", TIME_OPTS)}`;
};

/** "7:32 AM" — returns "—" for empty or invalid values. */
export const formatTime = (value: DateInput): string => {
  const parsed = toDate(value);
  if (!parsed) return "—";
  return parsed.date.toLocaleTimeString("en-US", TIME_OPTS);
};

export default formatDate;
