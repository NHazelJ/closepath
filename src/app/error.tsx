"use client";

import { ErrorMessage } from "@/components/error-message";

/** App-wide error boundary (A10). Never shows the raw error. */
export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <ErrorMessage error={error} retry={retry} />;
}
