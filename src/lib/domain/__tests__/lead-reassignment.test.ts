import { describe, expect, it } from "vitest";

import {
  checkReassignment,
  reassignmentEmail,
  reassignmentNote,
} from "@/lib/domain/lead-reassignment";

describe("checkReassignment", () => {
  it("F4-AC6 allows moving a lead to another active agent", () => {
    expect(checkReassignment("a", { id: "b", active: true })).toBe("OK");
  });

  it("F4-AC6 refuses an agent that does not exist", () => {
    expect(checkReassignment("a", null)).toBe("AGENT_NOT_FOUND");
  });

  it("F4-AC6 refuses an inactive agent, as routing does (F4-AC5)", () => {
    expect(checkReassignment("a", { id: "b", active: false })).toBe(
      "AGENT_INACTIVE",
    );
  });

  it("F4-AC6 refuses the agent who already has the lead", () => {
    expect(checkReassignment("a", { id: "a", active: true })).toBe(
      "SAME_AGENT",
    );
  });
});

describe("reassignmentNote", () => {
  it("F4-AC6 names both agents for the timeline", () => {
    expect(reassignmentNote("Avery Agent", "Blake Agent")).toBe(
      "Avery Agent → Blake Agent",
    );
  });
});

describe("reassignmentEmail", () => {
  const email = reassignmentEmail({
    agentName: "Blake Agent",
    leadName: "Rosa Diaz",
    leadUrl: "https://closepath.example/agent/leads/lead-1",
  });

  it("F4-AC6 tells the new agent which lead they now have", () => {
    expect(email.subject).toBe("New lead assigned to you: Rosa Diaz");
  });

  it("F4-AC6 greets the agent and links to the lead page", () => {
    expect(email.body).toContain("Hi Blake Agent,");
    expect(email.body).toContain("Rosa Diaz");
    expect(email.body).toContain(
      "https://closepath.example/agent/leads/lead-1",
    );
  });
});
