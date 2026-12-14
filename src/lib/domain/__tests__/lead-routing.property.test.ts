import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type RoutingAgent, routeLead } from "@/lib/domain/lead-routing";

const MINUTE = 60 * 1000;
const START = new Date("2026-12-01T17:00:00Z").getTime();

/** 1 to 6 fictional agents, any mix of active, with or without a past assignment. */
const agentsArb = fc
  .array(
    fc.record({
      active: fc.boolean(),
      lastAssignedAt: fc.option(
        fc
          .integer({ min: 1, max: 1000 })
          .map((m) => new Date(START - m * MINUTE)),
        { nil: null },
      ),
    }),
    { minLength: 1, maxLength: 6 },
  )
  .map((agents) => agents.map((agent, i) => ({ id: `agent-${i}`, ...agent })));

describe("routeLead properties", () => {
  it("F4-AC4 F4-AC5 keeps active agents' counts within 1 and never picks an inactive agent", () => {
    fc.assert(
      fc.property(
        agentsArb,
        fc.integer({ min: 0, max: 60 }),
        (initial, leadCount) => {
          let agents: RoutingAgent[] = initial;
          const counts = new Map<string, number>(
            agents.filter((a) => a.active).map((a) => [a.id, 0]),
          );

          for (let n = 1; n <= leadCount; n += 1) {
            const decision = routeLead({ city: null, price: null }, [], agents);
            if (counts.size === 0) {
              expect(decision).toBeNull();
              return;
            }
            expect(decision?.reason).toBe("round-robin");
            const id = decision?.agentId ?? "";
            expect(counts.has(id)).toBe(true);
            counts.set(id, (counts.get(id) ?? 0) + 1);
            // The caller's job: move the chosen agent's cursor to "now".
            const now = new Date(START + n * MINUTE);
            agents = agents.map((a) =>
              a.id === id ? { ...a, lastAssignedAt: now } : a,
            );
          }

          const values = [...counts.values()];
          if (values.length > 0) {
            expect(
              Math.max(...values) - Math.min(...values),
            ).toBeLessThanOrEqual(1);
          }
        },
      ),
    );
  });
});
