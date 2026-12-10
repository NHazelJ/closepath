"use server";

import { refresh } from "next/cache";

import {
  deleteRuleSchema,
  moveRuleSchema,
  type RoutingRuleField,
  routingRuleSchema,
} from "@/lib/validation/routing";
import {
  firstError,
  formField,
  GENERIC_ERROR,
  logActionFailure,
} from "@/server/actions/form-helpers";
import {
  createRoutingRule,
  deleteRoutingRule,
  moveRoutingRule,
  type RuleWriteRefusal,
  type RuleWriteResult,
} from "@/server/routing";

/**
 * F4-AC3 routing-rule actions: add, move and delete a rule. Each validates (Zod), then
 * calls the DAL, which allows the broker only (F4-AC1); then it refreshes. Failures come
 * back as `{ ok: false, error }`, never as thrown errors (A10).
 */

export type RoutingActionResult =
  | { ok: true; data: { ruleId: string } }
  | { ok: false; error: string; field?: RoutingRuleField };

const REFUSAL_MESSAGES: Record<Exclude<RuleWriteRefusal, "AT_EDGE">, string> = {
  UNAUTHENTICATED: "Sign in to continue.",
  FORBIDDEN: "Only the broker can change routing.",
  NOT_FOUND: "That rule no longer exists.",
  AGENT_NOT_FOUND: "That agent was not found.",
  CHANGED: "Routing just changed. Reload the page and try again.",
};

const RULE_FIELDS: readonly RoutingRuleField[] = [
  "cities",
  "minPrice",
  "maxPrice",
  "agentId",
];

function isRuleField(value: unknown): value is RoutingRuleField {
  return RULE_FIELDS.some((field) => field === value);
}

function finish(
  result: RuleWriteResult,
  atEdge = "That rule can't move further.",
): RoutingActionResult {
  if (!result.ok) {
    return {
      ok: false,
      error:
        result.reason === "AT_EDGE" ? atEdge : REFUSAL_MESSAGES[result.reason],
    };
  }
  refresh();
  return { ok: true, data: { ruleId: result.ruleId } };
}

export async function createRule(
  _previous: RoutingActionResult | null,
  formData: FormData,
): Promise<RoutingActionResult> {
  try {
    const parsed = routingRuleSchema.safeParse({
      cities: formField(formData, "cities"),
      minPrice: formField(formData, "minPrice"),
      maxPrice: formField(formData, "maxPrice"),
      agentId: formField(formData, "agentId"),
    });
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      return {
        ok: false,
        error: firstError(parsed.error),
        ...(isRuleField(field) ? { field } : {}),
      };
    }
    return finish(await createRoutingRule(parsed.data));
  } catch (error) {
    logActionFailure("routing.action_failed", error);
    return { ok: false, error: GENERIC_ERROR };
  }
}

export async function moveRule(
  _previous: RoutingActionResult | null,
  formData: FormData,
): Promise<RoutingActionResult> {
  try {
    const parsed = moveRuleSchema.safeParse({
      ruleId: formField(formData, "ruleId"),
      direction: formField(formData, "direction"),
    });
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    const { ruleId, direction } = parsed.data;
    return finish(
      await moveRoutingRule(ruleId, direction),
      direction === "up"
        ? "That rule is already first."
        : "That rule is already last.",
    );
  } catch (error) {
    logActionFailure("routing.action_failed", error);
    return { ok: false, error: GENERIC_ERROR };
  }
}

export async function deleteRule(
  _previous: RoutingActionResult | null,
  formData: FormData,
): Promise<RoutingActionResult> {
  try {
    const parsed = deleteRuleSchema.safeParse({
      ruleId: formField(formData, "ruleId"),
    });
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    return finish(await deleteRoutingRule(parsed.data.ruleId));
  } catch (error) {
    logActionFailure("routing.action_failed", error);
    return { ok: false, error: GENERIC_ERROR };
  }
}
