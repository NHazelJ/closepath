import { BROKERAGE_TIME_ZONE } from "@/lib/domain/brokerage-time";

const USD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const NUMBER = new Intl.NumberFormat("en-US");

/** Whole-dollar price, such as $884,000. */
export const formatPrice = (price: number) => USD.format(price);

/** Thousands separators, such as 1,221. */
export const formatNumber = (value: number) => NUMBER.format(value);

/** "1 bed" / "3 beds", "1 bath" / "2.5 baths". */
export function pluralize(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * A stored code for display: MULTI_FAMILY → Multi-family, PENDING → Pending, AGENT → Agent.
 * Use a label map instead only where the PRD names differ, such as LEAD_STATUS_LABELS.
 */
export function formatCodeLabel(code: string) {
  const words = code.toLowerCase().replaceAll("_", "-");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: BROKERAGE_TIME_ZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
});

const DATE_TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: BROKERAGE_TIME_ZONE,
  dateStyle: "medium",
  timeStyle: "short",
});

/** A calendar date in the brokerage time zone, such as Nov 1, 2026. */
export const formatDate = (date: Date) => DATE.format(date);

/** A UTC timestamp as the brokerage reads it, e.g. "Dec 3, 2026, 10:00 AM" (Los Angeles). */
export const formatDateTime = (date: Date) => DATE_TIME.format(date);

/** A duration such as 45 min, 2 h 30 min or 1 d 4 h, rounded to the minute. */
export function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
  }
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return rest === 0 ? `${days} d` : `${days} d ${rest} h`;
}
