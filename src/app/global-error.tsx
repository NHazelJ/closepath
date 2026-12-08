"use client";

import "./globals.css";

import { ErrorMessage } from "@/components/error-message";

/**
 * Error boundary for the root layout itself (A10). It replaces the layout, so
 * it renders its own html and body.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <title>Something went wrong | ClosePath</title>
        <ErrorMessage error={error} retry={retry} />
      </body>
    </html>
  );
}
