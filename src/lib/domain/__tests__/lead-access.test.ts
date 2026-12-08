import { describe, expect, it } from "vitest";

import { canAccessLead, type LeadViewer } from "@/lib/domain/lead-access";

const LEAD = { agentId: "agent-a" };

const agent = (agentProfileId: string | null): LeadViewer => ({
  role: "AGENT",
  agentProfileId,
});

describe("canAccessLead", () => {
  it("F2-AC1 lets an agent open a lead assigned to them", () => {
    expect(canAccessLead(agent("agent-a"), LEAD)).toBe(true);
  });

  it("F2-AC1 denies an agent a lead assigned to another agent", () => {
    expect(canAccessLead(agent("agent-b"), LEAD)).toBe(false);
  });

  it("F2-AC1 denies an agent account that has no agent profile", () => {
    expect(canAccessLead(agent(null), LEAD)).toBe(false);
    expect(canAccessLead(agent(""), { agentId: "" })).toBe(false);
  });

  it("F2-AC1 lets the broker open every lead", () => {
    expect(canAccessLead({ role: "BROKER", agentProfileId: null }, LEAD)).toBe(
      true,
    );
    expect(
      canAccessLead({ role: "BROKER", agentProfileId: "agent-b" }, LEAD),
    ).toBe(true);
  });

  it("F2-AC1 denies a homebuyer, even one whose id matches the lead's agent", () => {
    expect(
      canAccessLead({ role: "HOMEBUYER", agentProfileId: null }, LEAD),
    ).toBe(false);
    expect(
      canAccessLead({ role: "HOMEBUYER", agentProfileId: "agent-a" }, LEAD),
    ).toBe(false);
  });
});
