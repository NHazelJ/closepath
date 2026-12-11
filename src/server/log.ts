import "server-only";

/**
 * One JSON line per event, for the server logs (A09). Never log passwords or tokens.
 * Warnings are expected events such as a denied request; errors are failures.
 */
export function logEvent(
  level: "warn" | "error",
  event: { type: string } & Record<string, unknown>,
): void {
  const line = JSON.stringify({
    level,
    at: new Date().toISOString(),
    ...event,
  });
  if (level === "error") console.error(line);
  else console.warn(line);
}
