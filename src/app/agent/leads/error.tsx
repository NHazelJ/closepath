"use client";

import { ErrorMessage } from "@/components/error-message";

/**
 * Error state for /agent/leads and /agent/leads/[id]: the app-wide error page, with the
 * digest and never the raw error (A10).
 */
export default function LeadsError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <ErrorMessage error={error} retry={retry} />;
}
