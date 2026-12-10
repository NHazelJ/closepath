"use server";

import type { RoutingRuleField } from "@/lib/validation/routing";

/**
 * F4-AC3 routing-rule actions: add, move and delete a rule. Broker only (F4-AC1).
 */

export type RoutingActionResult =
  | { ok: true; data: { ruleId: string } }
  | { ok: false; error: string; field?: RoutingRuleField };

type RoutingAction = (
  previous: RoutingActionResult | null,
  formData: FormData,
) => Promise<RoutingActionResult>;

const notImplemented: RoutingAction = async () => ({
  ok: false,
  error: "Not implemented.",
});

export const createRule: RoutingAction = notImplemented;
export const moveRule: RoutingAction = notImplemented;
export const deleteRule: RoutingAction = notImplemented;
