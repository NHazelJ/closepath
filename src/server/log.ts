import "server-only";

/**
 * One JSON line per event, for the server logs (A09). Never log passwords or tokens.
 * Warnings are expected events such as a denied request; errors are failures.
 */
export function logEvent(
  level: "warn" | "error",
  event: { type: string } & Record<
    string,
    string | number | boolean | null | undefined
  >,
): void {
  // Flat values only, so a whole request body can't be logged by mistake.
  // level and at come last, so an event can't overwrite them.
  const line = JSON.stringify({
    ...event,
    level,
    at: new Date().toISOString(),
  });
  if (level === "error") console.error(line);
  else console.warn(line);
}
