import "server-only";

import type { z } from "zod";

/**
 * Helpers shared by the Server Action files. They live here because a "use server"
 * file may only export async functions (the actions themselves).
 */

export const GENERIC_ERROR = "Something went wrong. Please try again.";

/** A form field as a string, or undefined when it is missing. */
export function field(formData: FormData, name: string): unknown {
  const value = formData.get(name);
  return value === null ? undefined : value;
}

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form and try again.";
}

/**
 * Runs an action and turns any unexpected error into a generic result (fail closed,
 * A10). Logs only the error's name and `type`, never the request body.
 */
export async function safely<R extends { ok: boolean }>(
  type: string,
  action: () => Promise<R>,
): Promise<R | { ok: false; error: string }> {
  try {
    return await action();
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        at: new Date().toISOString(),
        type,
        reason: error instanceof Error ? error.name : "UNKNOWN",
      }),
    );
    return { ok: false, error: GENERIC_ERROR };
  }
}
