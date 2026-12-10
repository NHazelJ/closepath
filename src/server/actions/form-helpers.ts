import type { z } from "zod";

/**
 * Helpers shared by the Server Actions. Not a "use server" file, so nothing here is
 * callable from the client.
 */

/** A form field as FormData holds it, or undefined when it is missing. */
export function formField(formData: FormData, name: string): unknown {
  const value = formData.get(name);
  return value === null ? undefined : value;
}

/** The first validation message, for the form's inline error. */
export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form and try again.";
}

export const GENERIC_ERROR = "Something went wrong. Please try again.";

/** Logs an unexpected action error by name only: never the message or stack (A10). */
export function logActionFailure(type: string, error: unknown): void {
  console.error(
    JSON.stringify({
      level: "error",
      at: new Date().toISOString(),
      type,
      reason: error instanceof Error ? error.name : "UNKNOWN",
    }),
  );
}
