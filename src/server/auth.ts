import "server-only";

import { headers } from "next/headers";
import { cache } from "react";

import { decideAccess, type Role, ROLES } from "@/lib/domain/access";
import { auth } from "@/server/better-auth";
import { logSecurityEvent } from "@/server/security-log";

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
  try {
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (session === null) return null;
    const { id, name, email, role } = session.user;
    if (!isRole(role)) {
      logSecurityEvent({
        type: "auth.session_error",
        userId: id,
        reason: "UNKNOWN_ROLE",
      });
      return null;
    }
    return { id, name, email, role };
  } catch (error) {
    logSecurityEvent({
      type: "auth.session_error",
      reason: error instanceof Error ? error.name : "UNKNOWN",
    });
    return null;
  }
}

function isRole(value: unknown): value is Role {
  return ROLES.some((role) => role === value);
}

/** getUserFromHeaders(await headers()), deduplicated per request with React cache(). */
export const getCurrentUser: () => Promise<CurrentUser | null> = cache(
  async () => getUserFromHeaders(await headers()),
);

/**
 * Returns `user` when decideAccess() allows it; otherwise logs the denial
 * ("auth.access_denied", A09) and throws UnauthenticatedError or ForbiddenError.
 */
export function assertRole(
  user: CurrentUser | null,
  allowed: readonly Role[],
): CurrentUser {
  const decision = decideAccess(user, allowed);
  if (decision === "allow" && user !== null) return user;
  logSecurityEvent({
    type: "auth.access_denied",
    userId: user?.id,
    role: user?.role,
    resource: `requireRole(${allowed.join(",")})`,
    reason: decision,
  });
  throw decision === "unauthenticated"
    ? new UnauthenticatedError()
    : new ForbiddenError();
}

/** assertRole(await getCurrentUser(), allowed). Use at the top of DAL functions and actions. */
export async function requireRole(
  ...allowed: readonly Role[]
): Promise<CurrentUser> {
  return assertRole(await getCurrentUser(), allowed);
}
