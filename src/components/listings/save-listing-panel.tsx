"use client";

import { useActionState } from "react";

import { SaveListingButtonView } from "@/components/listings/save-listing-button";
import { setSaved } from "@/server/actions/listings";

/** F1-AC7: the client half of the Save toggle; the Server Action authorizes and writes. */
export function SaveListingPanel({
  listingId,
  saved,
}: {
  listingId: string;
  saved: boolean;
}) {
  const [result, action, pending] = useActionState(setSaved, null);
  return (
    <SaveListingButtonView
      listingId={listingId}
      saved={saved}
      result={result}
      pending={pending}
      action={action}
    />
  );
}
