/**
 * Time in the one brokerage (ADR-10): its zone, durations, and calendar dates shared by
 * the call list (F2-AC7) and the broker dashboard (F4-AC2). Pure: callers pass the instant.
 */

/** Times are stored in UTC and shown, and counted as "today", in this zone. */
export const BROKERAGE_TIME_ZONE = "America/Los_Angeles";

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;

const DATE_PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: BROKERAGE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  weekday: "short",
});

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** `YYYY-MM-DD` for a UTC calendar date; day overflow rolls into the next month. */
const dateKey = (year: number, month: number, day: number) =>
  new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);

/** The LA calendar date as `YYYY-MM-DD`, so a later date compares greater as a string. */
export function brokerageDateKey(date: Date): string {
  return brokerageDate(date).key;
}

function brokerageDate(date: Date) {
  const parts = Object.fromEntries(
    DATE_PARTS.formatToParts(date).map((part) => [part.type, part.value]),
  );
  const [year, month, day] = [parts.year, parts.month, parts.day].map(Number);
  return {
    key: `${parts.year}-${parts.month}-${parts.day}`,
    year: year ?? 0,
    month: month ?? 0,
    day: day ?? 0,
    /** 0 for Monday through 6 for Sunday. */
    weekday: WEEKDAYS.indexOf(parts.weekday ?? ""),
  };
}

/** The first and last date keys (Monday, Sunday) of now's week in LA. */
export function brokerageWeek(now: Date): { first: string; last: string } {
  const { year, month, day, weekday } = brokerageDate(now);
  return {
    first: dateKey(year, month, day - weekday),
    last: dateKey(year, month, day - weekday + 6),
  };
}
