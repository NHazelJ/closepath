/**
 * F1-AC9 duplicate leads: a "Request info" from an email that already asked within the
 * last 24 hours is added to that lead instead of creating a new one. Any listing counts.
 * Pure: the DAL passes the candidate leads with their latest inquiry time, and `now`.
 */

import { DAY_MS } from "@/lib/domain/brokerage-time";

export const MERGE_WINDOW_MS = DAY_MS;

export type MergeCandidate = {
  id: string;
  email: string;
  /** The lead's latest INQUIRY activity, or null if it has none. */
  lastInquiryAt: Date | null;
};

/** The id of the lead to add the inquiry to, or null to create a new lead. */
export function findLeadToMerge(
  leads: readonly MergeCandidate[],
  email: string,
  now: Date,
): string | null {
  const target = email.toLowerCase();
  let best: { id: string; at: number } | null = null;
  for (const lead of leads) {
    if (lead.lastInquiryAt === null || lead.email.toLowerCase() !== target) {
      continue;
    }
    const at = lead.lastInquiryAt.getTime();
    if (now.getTime() - at > MERGE_WINDOW_MS) continue;
    if (best === null || at > best.at) best = { id: lead.id, at };
  }
  return best?.id ?? null;
}
