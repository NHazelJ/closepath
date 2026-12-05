"use client";

/** Stub (red): #12 app-wide error boundary. */
export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  void error;
  void retry;
  return null;
}
