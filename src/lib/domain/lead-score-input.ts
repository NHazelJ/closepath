/**
 * F2-AC5 glue: turns the lead rows the DAL loads into the input scoreLead() takes.
 * Pure: no database, no clock.
 */
import type {
  LeadScoreInput,
  LeadStatus,
  ShowingStatus,
} from "@/lib/domain/lead-scoring";
import type { ActivityType } from "@/lib/domain/lead-timeline";

/** The fields of a lead (and its buyer account) that scoring reads. */
export type LeadScoreRow = {
  status: LeadStatus;
  phone: string | null;
  activities: readonly { type: ActivityType; createdAt: Date }[];
  buyer: {
    savedListings: readonly { savedAt: Date }[];
    showings: readonly { createdAt: Date; status: ShowingStatus }[];
  } | null;
};

/**
 * Inquiries are the lead's INQUIRY activities. Saved homes and showings come from the
 * buyer account, not the timeline, so an unsaved home stops counting.
 */
export function toScoreInput(row: LeadScoreRow): LeadScoreInput {
  return {
    status: row.status,
    phone: row.phone,
    inquiries: row.activities
      .filter((activity) => activity.type === "INQUIRY")
      .map((activity) => ({ at: activity.createdAt })),
    savedHomes:
      row.buyer?.savedListings.map((saved) => ({ savedAt: saved.savedAt })) ??
      [],
    showingRequests:
      row.buyer?.showings.map((showing) => ({
        requestedAt: showing.createdAt,
        status: showing.status,
      })) ?? [],
  };
}
