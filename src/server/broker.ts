import "server-only";

import type { BrokerDashboard } from "@/lib/domain/broker-dashboard";

/**
 * F4 broker data access (ADR-4): the dashboard and manual reassignment. Broker only
 * (F4-AC1). User-specific, so never cached (ADR-11).
 */

export type AgentOption = { id: string; name: string };

export type ReassignRefusal =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "AGENT_NOT_FOUND"
  | "AGENT_INACTIVE"
  | "SAME_AGENT"
  | "CHANGED";

export type ReassignResult =
  { ok: true; activityId: string } | { ok: false; reason: ReassignRefusal };

const notImplemented = async (): Promise<never> => {
  throw new Error("Not implemented.");
};

export const getBrokerDashboard: () => Promise<BrokerDashboard> =
  notImplemented;

export const getReassignTargets: () => Promise<AgentOption[] | null> =
  notImplemented;

export const reassignLead: (
  leadId: string,
  toAgentId: string,
) => Promise<ReassignResult> = notImplemented;
