import { describe, expect, it } from "vitest";

import { nextPriority, ruleToSwapWith } from "@/lib/domain/routing-rule-order";

/** Out of order on purpose, with a gap: the order comes from priority. */
const RULES = [
  { id: "c", priority: 7 },
  { id: "a", priority: 1 },
  { id: "b", priority: 2 },
];

describe("nextPriority", () => {
  it("F4-AC3 puts the first rule at priority 1", () => {
    expect(nextPriority([])).toBe(1);
  });

  it("F4-AC3 puts a new rule after the last one", () => {
    expect(nextPriority(RULES)).toBe(8);
  });
});

describe("ruleToSwapWith", () => {
  it("F4-AC3 moving up swaps with the rule just before it", () => {
    expect(ruleToSwapWith(RULES, "c", "up")).toBe("b");
    expect(ruleToSwapWith(RULES, "b", "up")).toBe("a");
  });

  it("F4-AC3 moving down swaps with the rule just after it", () => {
    expect(ruleToSwapWith(RULES, "a", "down")).toBe("b");
    expect(ruleToSwapWith(RULES, "b", "down")).toBe("c");
  });

  it("F4-AC3 the first rule can't move up and the last can't move down", () => {
    expect(ruleToSwapWith(RULES, "a", "up")).toBeNull();
    expect(ruleToSwapWith(RULES, "c", "down")).toBeNull();
  });

  it("F4-AC3 an unknown rule has nothing to swap with", () => {
    expect(ruleToSwapWith(RULES, "zzz", "up")).toBeNull();
  });
});
