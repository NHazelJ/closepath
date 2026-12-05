/**
 * #11 auth routes: which pages need a signed-in user, and where sign-in sends people.
 * Pure, so proxy.ts, Server Actions and pages share one definition.
 *
 * SHARED INTERFACE (orchestrator). Implemented by the backend worktree (#11).
 */

export const SIGN_IN_PATH = "/sign-in";
export const SIGN_UP_PATH = "/sign-up";
/** Where a user lands after signing in when no (safe) redirectTo was given. */
export const DEFAULT_AFTER_SIGN_IN = "/";
/** The query parameter that carries the page to return to after sign-in. */
export const REDIRECT_PARAM = "redirectTo";

/**
 * Path prefixes that need a signed-in user (proxy.ts redirects signed-out visitors).
 * Matching is by whole segment: "/agent" covers "/agent" and "/agent/leads",
 * but not "/agents" or "/agentx".
 */
export const PROTECTED_PATH_PREFIXES = [
  "/saved",
  "/showings",
  "/agent",
  "/broker",
] as const;

export function isProtectedPath(pathname: string): boolean {
  void pathname;
  throw new Error("Not implemented (#11)");
}

/**
 * Returns `raw` only when it is a same-site relative path ("/..."), else DEFAULT_AFTER_SIGN_IN.
 * Blocks open redirects (A01): absolute URLs, protocol-relative "//host", "/\\host",
 * other schemes, non-strings, and the sign-in/sign-up pages themselves (no loops).
 */
export function safeRedirectPath(raw: unknown): string {
  void raw;
  throw new Error("Not implemented (#11)");
}

/**
 * The sign-in URL that returns to `returnTo` (path plus query) afterward,
 * e.g. signInUrlFor("/agent/leads?status=NEW") === "/sign-in?redirectTo=%2Fagent%2Fleads%3Fstatus%3DNEW".
 * An unsafe `returnTo` gives plain SIGN_IN_PATH.
 */
export function signInUrlFor(returnTo: string): string {
  void returnTo;
  throw new Error("Not implemented (#11)");
}
