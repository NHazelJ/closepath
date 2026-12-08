"use client";

import { useActionState } from "react";

import { LeadActionsView } from "@/components/leads/lead-actions";
import type { LeadStatus } from "@/lib/domain/lead-scoring";
import { addNote, changeStatus, logCall } from "@/server/actions/leads";

/**
 * F2-AC4: the client half of the lead page actions. It holds each form's result and
 * pending state; the Server Actions do the validation and authorization.
 */
export function LeadActionsPanel({
  leadId,
  status,
}: {
  leadId: string;
  status: LeadStatus;
}) {
  const [noteState, noteAction, notePending] = useActionState(addNote, null);
  const [callState, callAction, callPending] = useActionState(logCall, null);
  const [statusState, statusAction, statusPending] = useActionState(
    changeStatus,
    null,
  );
  return (
    <LeadActionsView
      leadId={leadId}
      status={status}
      note={{ state: noteState, pending: notePending, action: noteAction }}
      call={{ state: callState, pending: callPending, action: callAction }}
      statusChange={{
        state: statusState,
        pending: statusPending,
        action: statusAction,
      }}
    />
  );
}
