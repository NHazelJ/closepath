/**
 * F4-AC3 rule order: rules run lowest priority first. Pure: the DAL reads the rules and
 * writes the new priorities.
 */

export type OrderedRule = { id: string; priority: number };

export type MoveDirection = "up" | "down";

/** After the last rule; 1 for the first. */
export function nextPriority(rules: readonly OrderedRule[]): number {
  return Math.max(0, ...rules.map((rule) => rule.priority)) + 1;
}

/** The rule just before (up) or after (down) `ruleId`; null at either end or if unknown. */
export function ruleToSwapWith(
  rules: readonly OrderedRule[],
  ruleId: string,
  direction: MoveDirection,
): string | null {
  const ordered = [...rules].sort((a, b) => a.priority - b.priority);
  const index = ordered.findIndex((rule) => rule.id === ruleId);
  if (index === -1) return null;
  return ordered[direction === "up" ? index - 1 : index + 1]?.id ?? null;
}
