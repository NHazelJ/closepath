"use client";

import { useActionState } from "react";

import { ReassignFormView } from "@/components/leads/reassign-form";
import { reassign } from "@/server/actions/broker";
import type { AgentOption } from "@/server/broker";

/** F4-AC6: the client half of the reassign form; the Server Action authorizes. */
export function ReassignPanel({
  leadId,
  agents,
}: {
  leadId: string;
  agents: readonly AgentOption[];
}) {
  const [state, action, pending] = useActionState(reassign, null);
  return (
    <ReassignFormView
      leadId={leadId}
      agents={agents}
      state={state}
      pending={pending}
      action={action}
    />
  );
}
