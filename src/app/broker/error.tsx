"use client";

import { ErrorMessage } from "@/components/error-message";

/** Error state for /broker: the digest, never the raw error (A10). */
export default function BrokerError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <ErrorMessage error={error} retry={retry} />;
}
