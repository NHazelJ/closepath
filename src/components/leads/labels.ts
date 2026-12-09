import type { LeadStatus, ScoreBand } from "@/lib/domain/lead-scoring";
import { parseStatusChange } from "@/lib/domain/lead-timeline";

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

/** "NEW → UNDER_CONTRACT" becomes "New → Under Contract"; any other text is shown as stored. */
export function formatStatusChange(body: string): string {
  const change = parseStatusChange(body);
  if (change === null) return body;
  return `${LEAD_STATUS_LABELS[change.from]} → ${LEAD_STATUS_LABELS[change.to]}`;
}
