/**
 * F2-AC1 lead access: who may see and change a lead. Pure: the DAL passes the signed-in
 * user's role and agent profile id, and calls this on every read and write (ADR-4).
 */
import type { Role } from "@/lib/auth-rules";

/** The signed-in user as the access rule sees them. */
export type LeadViewer = {
  role: Role;
  /** The user's AgentProfile id, or null when they have none. */
  agentProfileId: string | null;
};

/** The broker sees every lead; an agent only leads assigned to them; anyone else, none. */
export function canAccessLead(
  viewer: LeadViewer,
  lead: { agentId: string },
): boolean {
  if (viewer.role === "BROKER") return true;
  if (viewer.role !== "AGENT") return false;
  return (
    viewer.agentProfileId !== null &&
    viewer.agentProfileId !== "" &&
    viewer.agentProfileId === lead.agentId
  );
}
