import type { ReactNode } from "react";

import type { RoutingActionResult } from "@/server/actions/routing";
import type { RoutingAgentOption, RoutingRuleRow } from "@/server/routing";

/** F4-AC3: the routing-rule views. Pure, so they can be tested without a browser. */

export type RoutingForm = {
  state: RoutingActionResult | null;
  pending: boolean;
  action: (formData: FormData) => void;
};

export const RoutingRulesTable: (props: {
  rules: readonly RoutingRuleRow[];
  /** The move and delete controls for a rule; the page wires them to the actions. */
  actions: (rule: RoutingRuleRow, index: number) => ReactNode;
}) => null = () => null;

export const RuleFormView: (props: {
  agents: readonly RoutingAgentOption[];
  form: RoutingForm;
}) => null = () => null;

export const RuleRowActionsView: (props: {
  ruleId: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  move: RoutingForm;
  remove: RoutingForm;
}) => null = () => null;
