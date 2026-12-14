"use client";

import { useActionState } from "react";

import { RequestInfoFormView } from "@/components/listings/request-info-form";
import { requestInfo } from "@/server/actions/leads";

/**
 * F1-AC8: the client half of the "Request info" form. It holds the result and pending
 * state; the Server Action validates, rate-limits and records the lead.
 */
export function RequestInfoPanel({ listingId }: { listingId: string }) {
  const [state, action, pending] = useActionState(requestInfo, null);
  return (
    <RequestInfoFormView
      listingId={listingId}
      state={state}
      pending={pending}
      action={action}
    />
  );
}
