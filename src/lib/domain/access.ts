/**
 * #11 role-based access decision. Pure: the DAL (src/server/auth.ts) loads the user,
 * then asks this function whether the user may continue. It fails closed.
 *
 * SHARED INTERFACE (orchestrator). Implemented by the backend worktree (#11).
 */

/** Mirrors the Prisma `Role` enum without importing Prisma (ADR-5). */
export const ROLES = ["HOMEBUYER", "AGENT", "BROKER"] as const;
export type Role = (typeof ROLES)[number];

/** The minimum the access check needs to know about the signed-in user. */
export type AccessSubject = { id: string; role: Role };

export type AccessDecision = "allow" | "unauthenticated" | "forbidden";

/**
 * - no user → "unauthenticated"
 * - user whose role is in `allowed` → "allow"
 * - anything else (wrong role, empty `allowed`, unknown role value) → "forbidden"
 */
export function decideAccess(
  user: AccessSubject | null,
  allowed: readonly Role[],
): AccessDecision {
  if (user === null) return "unauthenticated";
  const knownRole = ROLES.includes(user.role);
  return knownRole && allowed.includes(user.role) ? "allow" : "forbidden";
}
