/**
 * F2-AC3 lead timeline: entry order and labels. Pure: the DAL reads LeadActivity rows
 * and the page shows them in this order.
 */
import { ascending } from "@/lib/domain/compare";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/domain/lead-scoring";

/** Mirrors the Prisma `ActivityType` enum without importing Prisma. */
export const ACTIVITY_TYPES = [
  "INQUIRY",
  "SAVED_HOME",
  "NOTE",
  "CALL",
  "EMAIL_SENT",
  "SHOWING_REQUESTED",
  "SHOWING_CONFIRMED",
  "SHOWING_DECLINED",
  "SHOWING_CANCELLED",
  "STATUS_CHANGE",
  "REASSIGNMENT",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

const ACTIVITY_LABELS: Record<ActivityType, string> = {
  INQUIRY: "Inquiry",
  SAVED_HOME: "Saved a home",
  NOTE: "Note",
  CALL: "Call logged",
  EMAIL_SENT: "Email sent",
  SHOWING_REQUESTED: "Showing requested",
  SHOWING_CONFIRMED: "Showing confirmed",
  SHOWING_DECLINED: "Showing declined",
  SHOWING_CANCELLED: "Showing cancelled",
  STATUS_CHANGE: "Status changed",
  REASSIGNMENT: "Reassigned",
};

export function activityLabel(type: ActivityType): string {
  return ACTIVITY_LABELS[type];
}

/** How a STATUS_CHANGE body separates the old status from the new one. */
export const STATUS_CHANGE_SEPARATOR = " → ";

const isLeadStatus = (value: string): value is LeadStatus =>
  LEAD_STATUSES.some((status) => status === value);

/** The body of a STATUS_CHANGE entry, such as "NEW → CONTACTED" (F2-AC4). */
export function statusChangeBody(from: LeadStatus, to: LeadStatus): string {
  return `${from}${STATUS_CHANGE_SEPARATOR}${to}`;
}

/** The statuses in a statusChangeBody() string, or null for any other text. */
export function parseStatusChange(
  body: string,
): { from: LeadStatus; to: LeadStatus } | null {
  const parts = body.split(STATUS_CHANGE_SEPARATOR);
  if (parts.length !== 2) return null;
  const [from, to] = parts;
  return isLeadStatus(from) && isLeadStatus(to) ? { from, to } : null;
}

/** Newest first; entries at the same time go by id, descending. Returns a new array. */
export function sortTimeline<T extends { id: string; createdAt: Date }>(
  entries: readonly T[],
): T[] {
  return [...entries].sort(
    (a, b) =>
      ascending(b.createdAt.getTime(), a.createdAt.getTime()) ||
      ascending(b.id, a.id),
  );
}
