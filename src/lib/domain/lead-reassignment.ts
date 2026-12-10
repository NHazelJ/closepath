/**
 * F4-AC6 manual reassignment: whether the broker may move a lead to an agent, and the
 * timeline entry and email that record it. Pure: no database, no clock.
 */

export type ReassignTarget = { id: string; active: boolean };

export type ReassignCheck =
  "OK" | "AGENT_NOT_FOUND" | "AGENT_INACTIVE" | "SAME_AGENT";

export const checkReassignment: (
  currentAgentId: string,
  target: ReassignTarget | null,
) => ReassignCheck = () => "OK";

export const reassignmentNote: (
  fromName: string,
  toName: string,
) => string = () => "";

export const reassignmentEmail: (input: {
  agentName: string;
  leadName: string;
  leadUrl: string;
}) => { subject: string; body: string } = () => ({ subject: "", body: "" });
