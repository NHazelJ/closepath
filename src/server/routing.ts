import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { MoveDirection } from "@/lib/domain/routing-rule-order";
import type { RoutingRuleFormValues } from "@/lib/validation/routing";

/**
 * F4 routing data access (ADR-4): the broker's rule management (F4-AC3, broker only per
 * F4-AC1) and the agent assignment for a new lead (F4-AC3 to F4-AC5).
 */

export type RoutingRuleRow = {
  id: string;
  priority: number;
  cities: string[];
  minPrice: number | null;
  maxPrice: number | null;
  agentId: string;
  agentName: string;
  agentActive: boolean;
};

export type RoutingAgentOption = { id: string; name: string; active: boolean };

export type RoutingPageData = {
  /** Highest priority (lowest number) first. */
  rules: RoutingRuleRow[];
  /** Every agent, by name, for the rule form. */
  agents: RoutingAgentOption[];
};

export type RuleWriteRefusal =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "AGENT_NOT_FOUND"
  | "AT_EDGE"
  | "CHANGED";

export type RuleWriteResult =
  { ok: true; ruleId: string } | { ok: false; reason: RuleWriteRefusal };

/** What assignment reads and writes; `db` or a transaction's client. */
export type RoutingClient = Pick<
  Prisma.TransactionClient,
  "routingRule" | "agentProfile"
>;

const notImplemented = async (): Promise<never> => {
  throw new Error("Not implemented.");
};

export const getRoutingRules: () => Promise<RoutingPageData> = notImplemented;

export const createRoutingRule: (
  input: RoutingRuleFormValues,
) => Promise<RuleWriteResult> = notImplemented;

export const deleteRoutingRule: (ruleId: string) => Promise<RuleWriteResult> =
  notImplemented;

export const moveRoutingRule: (
  ruleId: string,
  direction: MoveDirection,
) => Promise<RuleWriteResult> = notImplemented;

export const assignNewLeadAgent: (
  client: RoutingClient,
  listing: { city: string; price: number; agentId: string },
  now: Date,
) => Promise<string> = notImplemented;
