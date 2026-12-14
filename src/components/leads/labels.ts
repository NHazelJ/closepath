import type { LeadStatus, ScoreBand } from "@/lib/domain/lead-scoring";
import {
  parseStatusChange,
  STATUS_CHANGE_SEPARATOR,
} from "@/lib/domain/lead-timeline";

/** The PRD's names for each lead status (F2-AC4); "Under Contract" isn't formatCodeLabel's. */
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
  const { from, to } = change;
  return `${LEAD_STATUS_LABELS[from]}${STATUS_CHANGE_SEPARATOR}${LEAD_STATUS_LABELS[to]}`;
}
