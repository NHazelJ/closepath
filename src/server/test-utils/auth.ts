import "server-only";

import type { Role } from "@/lib/domain/access";

/**
 * #11 integration-test helpers for auth. They go through the real Better Auth instance,
 * so passwords are hashed and sessions are real rows.
 *
 * SHARED INTERFACE (orchestrator). Implemented by the backend worktree (#11).
 */

export type TestUserInput = {
  name: string;
  email: string;
  password: string;
  /** Defaults to HOMEBUYER. AGENT and BROKER are set directly, as the seed does. */
  role?: Role;
};

/** Creates a user with an email+password account. Returns the new user's id. */
export async function createTestUser(
  input: TestUserInput,
): Promise<{ id: string }> {
  void input;
  throw new Error("Not implemented (#11)");
}

/**
 * Signs in through Better Auth and returns request Headers carrying the session cookie
 * (a `cookie` header), ready for getUserFromHeaders(). Throws if sign-in fails.
 */
export async function signInHeaders(
  email: string,
  password: string,
): Promise<Headers> {
  void email;
  void password;
  throw new Error("Not implemented (#11)");
}

/**
 * Sends a real HTTP-style request through Better Auth's handler (so its rate limiter and
 * hooks run), e.g. callAuthEndpoint("/sign-in/email", { email, password }, "203.0.113.7").
 * `path` is relative to /api/auth. `ip` is sent as x-forwarded-for.
 */
export async function callAuthEndpoint(
  path: string,
  body: unknown,
  ip?: string,
): Promise<Response> {
  void path;
  void body;
  void ip;
  throw new Error("Not implemented (#11)");
}
