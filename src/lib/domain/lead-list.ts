/**
 * F2-AC2 lead list: the status filter and name or email search for /agent/leads.
 * Pure: the DAL loads the viewer's leads, then filters them here.
 */
import type { LeadStatus } from "@/lib/domain/lead-scoring";

export type LeadSearch = { status?: LeadStatus; q?: string };

/** Leads matching every given filter, in their original order. Never mutates the input. */
export function filterLeads<
  T extends { name: string; email: string; status: LeadStatus },
>(leads: readonly T[], search: LeadSearch): T[] {
  const q = search.q?.trim().toLowerCase() ?? "";
  return leads.filter(
    (lead) =>
      (search.status === undefined || lead.status === search.status) &&
      (q === "" ||
        lead.name.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q)),
  );
}
