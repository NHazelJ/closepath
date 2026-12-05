import "server-only";

import type { Role } from "@/lib/domain/access";

/**
 * #11 Data Access Layer auth (ADR-4). Every page, action and DAL function that needs
 * the signed-in user goes through here. It fails closed: any error reading the session
 * means "no user".
 *
 * SHARED INTERFACE (orchestrator). Implemented by the backend worktree (#11), on top of
 * the Better Auth instance in src/server/better-auth.ts (backend-internal).
 */

/** Only the fields the UI needs (CLAUDE.md: never pass full records to the client). */
export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

/** No signed-in user. Pages turn it into a redirect to sign-in. */
export class UnauthenticatedError extends Error {
  constructor(message = "Sign in required.") {
    super(message);
    this.name = "UnauthenticatedError";
  }
}

/** Signed in, but the role is not allowed. Pages turn it into forbidden(). */
export class ForbiddenError extends Error {
  constructor(message = "You do not have access to this page.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * The user for a request's headers (its session cookie), or null.
 * Returns null, never throws, for: no cookie, an unknown/expired/forged token,
 * or any error while reading the session (logged as "auth.session_error").
 */
export async function getUserFromHeaders(
  requestHeaders: Headers,
): Promise<CurrentUser | null> {
  void requestHeaders;
  throw new Error("Not implemented (#11)");
}

/** getUserFromHeaders(await headers()), deduplicated per request with React cache(). */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  throw new Error("Not implemented (#11)");
}

/**
 * Returns `user` when decideAccess() allows it; otherwise logs the denial
 * ("auth.access_denied", A09) and throws UnauthenticatedError or ForbiddenError.
 */
export function assertRole(
  user: CurrentUser | null,
  allowed: readonly Role[],
): CurrentUser {
  void user;
  void allowed;
  throw new Error("Not implemented (#11)");
}

/** assertRole(await getCurrentUser(), allowed). Use at the top of DAL functions and actions. */
export async function requireRole(
  ...allowed: readonly Role[]
): Promise<CurrentUser> {
  void allowed;
  throw new Error("Not implemented (#11)");
}
