/**
 * F4 lead routing: pick the agent for a new lead.
 * Pure: no database, no clock. The caller saves the assignment and moves the
 * agent's lastAssignedAt forward.
 */

/** The lead fields routing reads: its listing's city and price, if any. */
export type RoutingLead = {
  city: string | null;
  price: number | null;
};

/** A routing rule. Empty `cities` and null bounds mean "any". */
export type RoutingRuleInput = {
  id: string;
  priority: number;
  cities: readonly string[];
  minPrice: number | null;
  maxPrice: number | null;
  agentId: string;
};

export type RoutingAgent = {
  id: string;
  active: boolean;
  lastAssignedAt: Date | null;
};

export type RoutingDecision =
  | { agentId: string; reason: "rule"; ruleId: string }
  | { agentId: string; reason: "round-robin" };

/** The agent for a new lead, or null when no agent is active. */
export const routeLead: (
  lead: RoutingLead,
  rules: readonly RoutingRuleInput[],
  agents: readonly RoutingAgent[],
) => RoutingDecision | null = () => {
  throw new Error("not implemented");
};
