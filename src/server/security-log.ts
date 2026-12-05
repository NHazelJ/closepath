import "server-only";

/**
 * #11 security event log (A09). Writes one JSON line per event with console.warn, so
 * events show up in Vercel's logs. Never log passwords, tokens or cookies.
 *
 * SHARED INTERFACE (orchestrator). Implemented by the backend worktree (#11).
 */

export type SecurityEventType =
  | "auth.sign_in_failed"
  | "auth.sign_up_failed"
  | "auth.access_denied"
  | "auth.session_error";

export type SecurityEvent = {
  type: SecurityEventType;
  /** The email that was tried (sign-in/sign-up failures). */
  email?: string;
  userId?: string;
  role?: string;
  /** What was being accessed, e.g. "requireRole(BROKER)" or a path. */
  resource?: string;
  /** A short, non-secret reason, e.g. "INVALID_EMAIL_OR_PASSWORD". */
  reason?: string;
};

/**
 * Emits `console.warn(JSON.stringify({ level: "warn", at: <ISO time>, ...event }))`.
 * One call, one line.
 */
export function logSecurityEvent(event: SecurityEvent): void {
  console.warn(
    JSON.stringify({ level: "warn", at: new Date().toISOString(), ...event }),
  );
}
