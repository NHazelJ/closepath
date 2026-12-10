/**
 * F4-AC3 rule order: rules run lowest priority first. Pure: the DAL reads the rules and
 * writes the new priorities.
 */

export type OrderedRule = { id: string; priority: number };

export type MoveDirection = "up" | "down";

export const nextPriority: (rules: readonly OrderedRule[]) => number = () => 0;

export const ruleToSwapWith: (
  rules: readonly OrderedRule[],
  ruleId: string,
  direction: MoveDirection,
) => string | null = () => null;
