import { describe, expect, it } from "vitest";
import {
  type RoutingAgent,
  type RoutingLead,
  type RoutingRuleInput,
  routeLead,
} from "@/lib/domain/lead-routing";

const at = (iso: string) => new Date(iso);

/** Fictional agents: all active; a1 got a lead most recently, a3 never. */
const AGENTS: RoutingAgent[] = [
  { id: "a1", active: true, lastAssignedAt: at("2026-12-09T18:00:00Z") },
  { id: "a2", active: true, lastAssignedAt: at("2026-12-01T18:00:00Z") },
  { id: "a3", active: true, lastAssignedAt: null },
];

function makeRule(
  id: string,
  overrides: Partial<RoutingRuleInput> = {},
): RoutingRuleInput {
  return {
    id,
    priority: 1,
    cities: [],
    minPrice: null,
    maxPrice: null,
    agentId: "a1",
    ...overrides,
  };
}

const LEAD: RoutingLead = { city: "Riverside", price: 500_000 };

describe("routeLead rules", () => {
  it("F4-AC3 assigns to the agent of a rule whose city matches", () => {
    const rules = [makeRule("r1", { cities: ["Riverside"], agentId: "a2" })];
    expect(routeLead(LEAD, rules, AGENTS)).toEqual({
      agentId: "a2",
      reason: "rule",
      ruleId: "r1",
    });
  });

  it("F4-AC3 matches the city ignoring case and surrounding spaces", () => {
    const rules = [makeRule("r1", { cities: [" riverside "], agentId: "a2" })];
    expect(routeLead(LEAD, rules, AGENTS)?.agentId).toBe("a2");
  });

  it("F4-AC3 skips a rule whose cities do not include the lead's city", () => {
    const rules = [makeRule("r1", { cities: ["Lakewood"], agentId: "a2" })];
    expect(routeLead(LEAD, rules, AGENTS)?.reason).toBe("round-robin");
  });

  it.each<[string, number | null, number | null, boolean]>([
    ["inside the range", 400_000, 600_000, true],
    ["equal to minPrice", 500_000, 600_000, true],
    ["equal to maxPrice", 400_000, 500_000, true],
    ["above maxPrice", 100_000, 499_999, false],
    ["below minPrice", 500_001, 900_000, false],
    ["with only minPrice set", 450_000, null, true],
    ["with only maxPrice set", null, 550_000, true],
  ])("F4-AC3 matches a price %s: %s", (_label, minPrice, maxPrice, matches) => {
    const rules = [makeRule("r1", { minPrice, maxPrice, agentId: "a2" })];
    expect(routeLead(LEAD, rules, AGENTS)?.reason).toBe(
      matches ? "rule" : "round-robin",
    );
  });

  it("F4-AC3 needs both the city and the price range to match", () => {
    const cityOnly = makeRule("r1", {
      cities: ["Riverside"],
      minPrice: 900_000,
      agentId: "a2",
    });
    expect(routeLead(LEAD, [cityOnly], AGENTS)?.reason).toBe("round-robin");
  });

  it("F4-AC3 uses the first matching rule by priority, not by array order", () => {
    const rules = [
      makeRule("late", { priority: 5, agentId: "a1" }),
      makeRule("early", { priority: 2, agentId: "a2" }),
    ];
    expect(routeLead(LEAD, rules, AGENTS)).toEqual({
      agentId: "a2",
      reason: "rule",
      ruleId: "early",
    });
  });

  it("F4-AC3 never matches a city or price rule for a lead with no listing", () => {
    const noListing: RoutingLead = { city: null, price: null };
    const rules = [
      makeRule("city", { cities: ["Riverside"], agentId: "a1" }),
      makeRule("price", { priority: 2, minPrice: 0, agentId: "a2" }),
    ];
    expect(routeLead(noListing, rules, AGENTS)?.reason).toBe("round-robin");
  });

  it("F4-AC3 does not change the rules or agents it is given", () => {
    const rules = [
      makeRule("late", { priority: 5 }),
      makeRule("early", { priority: 2 }),
    ];
    const agents = AGENTS.map((agent) => ({ ...agent }));
    routeLead(LEAD, rules, agents);
    expect(rules.map((rule) => rule.id)).toEqual(["late", "early"]);
    expect(agents).toEqual(AGENTS);
  });
});

describe("routeLead inactive agents", () => {
  const withA2Inactive = AGENTS.map((agent) =>
    agent.id === "a2" ? { ...agent, active: false } : agent,
  );

  it("F4-AC5 falls through a rule that names an inactive agent to the next rule", () => {
    const rules = [
      makeRule("r1", { priority: 1, agentId: "a2" }),
      makeRule("r2", { priority: 2, agentId: "a1" }),
    ];
    expect(routeLead(LEAD, rules, withA2Inactive)).toEqual({
      agentId: "a1",
      reason: "rule",
      ruleId: "r2",
    });
  });

  it("F4-AC5 falls through a rule whose agent is unknown", () => {
    const rules = [makeRule("r1", { agentId: "gone" })];
    expect(routeLead(LEAD, rules, AGENTS)?.reason).toBe("round-robin");
  });

  it("F4-AC5 never picks an inactive agent in round-robin", () => {
    const agents: RoutingAgent[] = [
      { id: "a1", active: true, lastAssignedAt: at("2026-12-09T18:00:00Z") },
      { id: "a2", active: false, lastAssignedAt: null },
    ];
    expect(routeLead(LEAD, [], agents)?.agentId).toBe("a1");
  });

  it("F4-AC5 returns null when no agent is active", () => {
    const agents = AGENTS.map((agent) => ({ ...agent, active: false }));
    const rules = [makeRule("r1", { agentId: "a1" })];
    expect(routeLead(LEAD, rules, agents)).toBeNull();
  });
});

describe("routeLead round-robin", () => {
  it("F4-AC4 gives an unmatched lead to an agent who never got one", () => {
    expect(routeLead(LEAD, [], AGENTS)).toEqual({
      agentId: "a3",
      reason: "round-robin",
    });
  });

  it("F4-AC4 gives an unmatched lead to the agent who least recently got one", () => {
    const agents = AGENTS.filter((agent) => agent.id !== "a3");
    expect(routeLead(LEAD, [], agents)?.agentId).toBe("a2");
  });

  it("F4-AC4 breaks a tie by the smaller agent id", () => {
    const same = at("2026-12-01T18:00:00Z");
    const agents: RoutingAgent[] = [
      { id: "b", active: true, lastAssignedAt: same },
      { id: "a", active: true, lastAssignedAt: same },
    ];
    expect(routeLead(LEAD, [], agents)?.agentId).toBe("a");
  });
});
