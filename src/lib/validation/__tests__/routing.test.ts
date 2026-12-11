import { describe, expect, it } from "vitest";

import {
  deleteRuleSchema,
  moveRuleSchema,
  routingRuleSchema,
} from "@/lib/validation/routing";

/** The form as FormData sends it: every value a string. */
function rule(fields: Partial<Record<string, string>> = {}) {
  return {
    cities: "Pasadena",
    minPrice: "",
    maxPrice: "",
    agentId: "agent-1",
    ...fields,
  };
}

/** The message and field of the first problem, or null when valid. */
function problem(input: unknown) {
  const parsed = routingRuleSchema.safeParse(input);
  if (parsed.success) return null;
  const issue = parsed.error.issues[0];
  return { field: issue?.path[0], message: issue?.message };
}

describe("routingRuleSchema", () => {
  it("F4-AC3 reads a city rule with no price bounds", () => {
    expect(routingRuleSchema.parse(rule())).toEqual({
      cities: ["Pasadena"],
      minPrice: null,
      maxPrice: null,
      agentId: "agent-1",
    });
  });

  it("F4-AC3 splits cities on commas, trims them and drops blanks and repeats", () => {
    const parsed = routingRuleSchema.parse(
      rule({ cities: " Pasadena, Glendale ,, pasadena ,Burbank" }),
    );

    expect(parsed.cities).toEqual(["Pasadena", "Glendale", "Burbank"]);
  });

  it("F4-AC3 reads a price-only rule as whole dollars", () => {
    expect(
      routingRuleSchema.parse(
        rule({ cities: " ", minPrice: "500000", maxPrice: "900000" }),
      ),
    ).toMatchObject({ cities: [], minPrice: 500_000, maxPrice: 900_000 });
  });

  it("F4-AC3 allows one price bound alone", () => {
    expect(routingRuleSchema.parse(rule({ maxPrice: "400000" }))).toMatchObject(
      { minPrice: null, maxPrice: 400_000 },
    );
  });

  it("F4-AC3 needs a city or a price bound, so a rule can't match everything", () => {
    expect(problem(rule({ cities: "", minPrice: "", maxPrice: "" }))).toEqual({
      field: "cities",
      message: "Add a city or a price range.",
    });
  });

  it.each(["-1", "12.5", "abc", "1e6"])(
    "F4-AC3 rejects %s as a price",
    (price) => {
      expect(problem(rule({ minPrice: price }))).toEqual({
        field: "minPrice",
        message: "Enter a whole dollar amount, such as 500000.",
      });
    },
  );

  it("F4-AC3 rejects a min price above the max price, on the max price field", () => {
    expect(problem(rule({ minPrice: "900000", maxPrice: "500000" }))).toEqual({
      field: "maxPrice",
      message: "Max price must be at least the min price.",
    });
  });

  it("F4-AC3 allows equal min and max prices", () => {
    expect(
      routingRuleSchema.safeParse(
        rule({ minPrice: "500000", maxPrice: "500000" }),
      ).success,
    ).toBe(true);
  });

  it("F4-AC3 needs an agent", () => {
    expect(problem(rule({ agentId: "" }))).toEqual({
      field: "agentId",
      message: "Choose an agent.",
    });
  });

  it("F4-AC3 limits a city name to 60 characters", () => {
    expect(problem(rule({ cities: "x".repeat(61) }))).toEqual({
      field: "cities",
      message: "Each city can be at most 60 characters.",
    });
  });
});

describe("moveRuleSchema and deleteRuleSchema", () => {
  it("F4-AC3 reads a rule id and a direction", () => {
    expect(moveRuleSchema.parse({ ruleId: "r1", direction: "up" })).toEqual({
      ruleId: "r1",
      direction: "up",
    });
    expect(deleteRuleSchema.parse({ ruleId: "r1" })).toEqual({ ruleId: "r1" });
  });

  it("F4-AC3 rejects an unknown direction and a missing rule", () => {
    expect(
      moveRuleSchema.safeParse({ ruleId: "r1", direction: "left" }).success,
    ).toBe(false);
    expect(deleteRuleSchema.safeParse({ ruleId: "" }).success).toBe(false);
  });
});
