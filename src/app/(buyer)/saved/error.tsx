"use client";

import { ErrorMessage } from "@/components/error-message";

/** Error state for /saved: the app-wide error page, digest only, never the raw error (A10). */
export default function SavedError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <ErrorMessage error={error} retry={retry} />;
}
