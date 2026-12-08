/**
 * The digest Next.js puts on a server error, or undefined. It is a hash that
 * matches the server log entry, so it is safe to show; the message is not.
 */
export function errorDigest(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("digest" in error)) {
    return undefined;
  }
  const { digest } = error;
  return typeof digest === "string" && digest !== "" ? digest : undefined;
}
