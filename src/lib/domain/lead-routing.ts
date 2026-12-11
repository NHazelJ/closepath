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

/** Ascending comparison without subtraction, so it is safe for strings and infinities. */
function ascending<V extends number | string>(a: V, b: V): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

const normalizeCity = (city: string) => city.trim().toLowerCase();

/** An empty city list matches any lead; otherwise the lead needs a listed city. */
function matchesCity(rule: RoutingRuleInput, city: string | null): boolean {
  if (rule.cities.length === 0) return true;
  if (city === null) return false;
  const wanted = normalizeCity(city);
  return rule.cities.some((ruleCity) => normalizeCity(ruleCity) === wanted);
}

/** Null bounds match any lead; otherwise the lead needs a price inside them (inclusive). */
function matchesPrice(rule: RoutingRuleInput, price: number | null): boolean {
  if (rule.minPrice === null && rule.maxPrice === null) return true;
  if (price === null) return false;
  return (
    (rule.minPrice === null || price >= rule.minPrice) &&
    (rule.maxPrice === null || price <= rule.maxPrice)
  );
}

/** Never-assigned agents sort before any assignment time. */
const assignedOrder = (at: Date | null) =>
  at === null ? Number.NEGATIVE_INFINITY : at.getTime();

/** Least recently assigned first, then the smaller id. */
function compareRoundRobin(a: RoutingAgent, b: RoutingAgent): number {
  return (
    ascending(
      assignedOrder(a.lastAssignedAt),
      assignedOrder(b.lastAssignedAt),
    ) || ascending(a.id, b.id)
  );
}

/**
 * The agent for a new lead: the first matching rule by priority whose agent is
 * active (F4-AC3, F4-AC5), else round-robin among active agents (F4-AC4).
 * Null when no agent is active. Never mutates its inputs.
 */
export function routeLead(
  lead: RoutingLead,
  rules: readonly RoutingRuleInput[],
  agents: readonly RoutingAgent[],
): RoutingDecision | null {
  const active = agents.filter((agent) => agent.active);
  const activeIds = new Set(active.map((agent) => agent.id));

  const rule = [...rules]
    .sort((a, b) => ascending(a.priority, b.priority))
    .find(
      (candidate) =>
        activeIds.has(candidate.agentId) &&
        matchesCity(candidate, lead.city) &&
        matchesPrice(candidate, lead.price),
    );
  if (rule) return { agentId: rule.agentId, reason: "rule", ruleId: rule.id };

  const [next] = [...active].sort(compareRoundRobin);
  return next ? { agentId: next.id, reason: "round-robin" } : null;
}
