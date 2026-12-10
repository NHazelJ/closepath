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
export function routeLead(
  lead: RoutingLead,
  rules: readonly RoutingRuleInput[],
  agents: readonly RoutingAgent[],
): RoutingDecision | null {
  const active = agents.filter((agent) => agent.active);
  const activeIds = new Set(active.map((agent) => agent.id));

  const ordered = [...rules].sort((a, b) => a.priority - b.priority);
  for (const rule of ordered) {
    if (!activeIds.has(rule.agentId)) continue;
    if (rule.cities.length > 0) {
      if (lead.city === null) continue;
      const city = lead.city.trim().toLowerCase();
      const cities = rule.cities.map((c) => c.trim().toLowerCase());
      if (!cities.includes(city)) continue;
    }
    if (rule.minPrice !== null || rule.maxPrice !== null) {
      if (lead.price === null) continue;
      if (rule.minPrice !== null && lead.price < rule.minPrice) continue;
      if (rule.maxPrice !== null && lead.price > rule.maxPrice) continue;
    }
    return { agentId: rule.agentId, reason: "rule", ruleId: rule.id };
  }

  if (active.length === 0) return null;
  const next = [...active].sort((a, b) => {
    const at = a.lastAssignedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
    const bt = b.lastAssignedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
    if (at !== bt) return at < bt ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  })[0];
  return { agentId: next.id, reason: "round-robin" };
}
