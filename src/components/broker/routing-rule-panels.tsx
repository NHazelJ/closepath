"use client";

import { useActionState } from "react";

import {
  RuleFormView,
  RuleRowActionsView,
} from "@/components/broker/routing-rules";
import { createRule, deleteRule, moveRule } from "@/server/actions/routing";
import type { RoutingAgentOption } from "@/server/routing";

/** F4-AC3: the client halves of the rule forms; the Server Actions authorize. */

export function RuleFormPanel({
  agents,
}: {
  agents: readonly RoutingAgentOption[];
}) {
  const [state, action, pending] = useActionState(createRule, null);
  return <RuleFormView agents={agents} form={{ state, action, pending }} />;
}

export function RuleRowActions({
  ruleId,
  canMoveUp,
  canMoveDown,
}: {
  ruleId: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  const [moveState, moveAction, movePending] = useActionState(moveRule, null);
  const [removeState, removeAction, removePending] = useActionState(
    deleteRule,
    null,
  );
  return (
    <RuleRowActionsView
      ruleId={ruleId}
      canMoveUp={canMoveUp}
      canMoveDown={canMoveDown}
      move={{ state: moveState, action: moveAction, pending: movePending }}
      remove={{
        state: removeState,
        action: removeAction,
        pending: removePending,
      }}
    />
  );
}
