/**
 * F4-AC6 manual reassignment: whether the broker may move a lead to an agent, and the
 * timeline entry and email that record it. Pure: no database, no clock.
 */

export type ReassignTarget = { id: string; active: boolean };

export type ReassignCheck =
  "OK" | "AGENT_NOT_FOUND" | "AGENT_INACTIVE" | "SAME_AGENT";

/** Inactive agents never receive leads (F4-AC5), and moving a lead to its own agent is a no-op. */
export function checkReassignment(
  currentAgentId: string,
  target: ReassignTarget | null,
): ReassignCheck {
  if (target === null) return "AGENT_NOT_FOUND";
  if (!target.active) return "AGENT_INACTIVE";
  if (target.id === currentAgentId) return "SAME_AGENT";
  return "OK";
}

/** The REASSIGNMENT timeline body. */
export function reassignmentNote(fromName: string, toName: string): string {
  return `${fromName} → ${toName}`;
}

/** The plain-text email that tells the new agent about the lead. */
export function reassignmentEmail(input: {
  agentName: string;
  leadName: string;
  leadUrl: string;
}): { subject: string; body: string } {
  return {
    subject: `New lead assigned to you: ${input.leadName}`,
    body: [
      `Hi ${input.agentName},`,
      "",
      `The broker assigned ${input.leadName} to you. Open the lead to see its timeline and follow up:`,
      input.leadUrl,
    ].join("\n"),
  };
}
