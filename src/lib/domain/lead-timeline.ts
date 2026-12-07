/**
 * F2-AC3 lead timeline: entry order and labels. Pure: the DAL reads LeadActivity rows
 * and the page shows them in this order.
 */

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

/** Newest first; entries at the same time go by id, descending. Returns a new array. */
export function sortTimeline<T extends { id: string; createdAt: Date }>(
  entries: readonly T[],
): T[] {
  return [...entries].sort(
    (a, b) =>
      b.createdAt.getTime() - a.createdAt.getTime() ||
      (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
  );
}
