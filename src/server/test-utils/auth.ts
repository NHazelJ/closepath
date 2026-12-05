import "server-only";

import type { Role } from "@/lib/domain/access";
import { auth } from "@/server/better-auth";
import { db } from "@/server/db";

/**
 * #11 integration-test helpers for auth. They go through the real Better Auth instance,
 * so passwords are hashed and sessions are real rows.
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
  const { name, email, password, role = "HOMEBUYER" } = input;
  const { user } = await auth.api.signUpEmail({
    body: { name, email, password },
  });
  if (role !== "HOMEBUYER") {
    await db.user.update({ where: { id: user.id }, data: { role } });
  }
  return { id: user.id };
}

/**
 * Signs in through Better Auth and returns request Headers carrying the session cookie
 * (a `cookie` header), ready for getUserFromHeaders(). Throws if sign-in fails.
 */
export async function signInHeaders(
  email: string,
  password: string,
): Promise<Headers> {
  const { headers } = await auth.api.signInEmail({
    body: { email, password },
    returnHeaders: true,
  });
  // "name=value; Path=/; HttpOnly ..." → "name=value"
  const cookie = headers
    .getSetCookie()
    .map((setCookie) => setCookie.split(";")[0])
    .join("; ");
  if (cookie === "") throw new Error("Sign-in returned no session cookie.");
  return new Headers({ cookie });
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
  const baseURL = auth.options.baseURL ?? "http://localhost:3000";
  const headers = new Headers({ "content-type": "application/json" });
  if (ip !== undefined) headers.set("x-forwarded-for", ip);
  const request = new Request(`${baseURL}/api/auth${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  return auth.handler(request);
}
