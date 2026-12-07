import type { LeadStatus, ScoreBand } from "@/lib/domain/lead-scoring";

/** The PRD's names for each lead status (F2-AC4). */
export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  SHOWING: "Showing",
  UNDER_CONTRACT: "Under Contract",
  CLOSED: "Closed",
  LOST: "Lost",
};

/** F2-AC6 band names. */
export const SCORE_BAND_LABELS: Record<ScoreBand, string> = {
  HOT: "Hot",
  WARM: "Warm",
  COLD: "Cold",
};

function isLeadStatus(value: string): value is LeadStatus {
  return Object.hasOwn(LEAD_STATUS_LABELS, value);
}

/** "NEW → UNDER_CONTRACT" becomes "New → Under Contract"; unknown parts stay as they are. */
export function formatStatusChange(body: string): string {
  return body
    .split(" → ")
    .map((part) => (isLeadStatus(part) ? LEAD_STATUS_LABELS[part] : part))
    .join(" → ");
}
