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
  return PROTECTED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** Sign-in and sign-up never redirect back to themselves. */
const AUTH_PAGES: readonly string[] = [SIGN_IN_PATH, SIGN_UP_PATH];

/** Only resolve against this to read the pathname; the origin is never trusted. */
const PARSE_BASE = "http://closepath.invalid";

/**
 * Returns `raw` only when it is a same-site relative path ("/..."), else DEFAULT_AFTER_SIGN_IN.
 * Blocks open redirects (A01): absolute URLs, protocol-relative "//host", "/\\host",
 * other schemes, non-strings, and the sign-in/sign-up pages themselves (no loops).
 */
export function safeRedirectPath(raw: unknown): string {
  if (typeof raw !== "string") return DEFAULT_AFTER_SIGN_IN;
  // One leading slash, then not a second slash or backslash ("//host", "/\\host").
  // Control characters are refused too, since browsers strip some of them.
  if (!/^\/(?![/\\])/.test(raw) || /[\u0000-\u001f\u007f]/.test(raw)) {
    return DEFAULT_AFTER_SIGN_IN;
  }
  let url: URL;
  try {
    url = new URL(raw, PARSE_BASE);
  } catch {
    return DEFAULT_AFTER_SIGN_IN;
  }
  if (url.origin !== PARSE_BASE) return DEFAULT_AFTER_SIGN_IN;
  if (AUTH_PAGES.includes(url.pathname)) return DEFAULT_AFTER_SIGN_IN;
  return raw;
}

/**
 * The sign-in URL that returns to `returnTo` (path plus query) afterward,
 * e.g. signInUrlFor("/agent/leads?status=NEW") === "/sign-in?redirectTo=%2Fagent%2Fleads%3Fstatus%3DNEW".
 * An unsafe `returnTo` gives plain SIGN_IN_PATH.
 */
export function signInUrlFor(returnTo: string): string {
  const safe = safeRedirectPath(returnTo);
  if (safe !== returnTo || safe === DEFAULT_AFTER_SIGN_IN) return SIGN_IN_PATH;
  const query = new URLSearchParams({ [REDIRECT_PARAM]: safe });
  return `${SIGN_IN_PATH}?${query.toString()}`;
}
