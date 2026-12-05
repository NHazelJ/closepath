"use client";

/** Stub (red): #12 root-layout error boundary. */
export default function GlobalError({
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
