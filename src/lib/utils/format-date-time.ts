import { BROKERAGE_TIME_ZONE } from "@/lib/domain/brokerage-time";

const DATE_TIME_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: BROKERAGE_TIME_ZONE,
  dateStyle: "medium",
  timeStyle: "short",
});

/** A UTC timestamp as the brokerage reads it, e.g. "Dec 3, 2026, 10:00 AM" (Los Angeles). */
export function formatDateTime(date: Date): string {
  return DATE_TIME_FORMAT.format(date);
}
