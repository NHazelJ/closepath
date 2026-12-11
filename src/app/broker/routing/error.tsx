"use client";

import { ErrorMessage } from "@/components/error-message";

/** Error state for /broker/routing: the digest, never the raw error (A10). */
export default function RoutingError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <ErrorMessage error={error} retry={retry} />;
}
