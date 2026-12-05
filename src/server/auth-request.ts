import "server-only";

import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies";
import { cookies } from "next/headers";

import { auth } from "@/server/better-auth";

/**
 * #11 sends a request through Better Auth's HTTP handler instead of `auth.api`.
 * Only the handler runs the rate limiter, so the sign-in and sign-up Server Actions
 * use this to stay inside the same per-IP limit as /api/auth (A07).
 * `forwardedFor` is the client IP (x-forwarded-for), and `userAgent` is kept on the session.
 */
export async function postToAuthHandler(
  path: string,
  body: unknown,
  client: { forwardedFor?: string | null; userAgent?: string | null } = {},
): Promise<Response> {
  const headers = new Headers({ "content-type": "application/json" });
  if (client.forwardedFor) headers.set("x-forwarded-for", client.forwardedFor);
  if (client.userAgent) headers.set("user-agent", client.userAgent);
  const baseURL = auth.options.baseURL ?? "http://localhost:3000";
  return auth.handler(
    new Request(`${baseURL}/api/auth${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
}

/**
 * Copies a Better Auth response's Set-Cookie headers into Next.js' cookie store, the
 * same way the nextCookies() plugin does for `auth.api` calls. Server Actions only.
 */
export async function applyAuthCookies(response: Response): Promise<void> {
  const setCookie = response.headers.get("set-cookie");
  if (setCookie === null) return;
  const store = await cookies();
  for (const [name, attributes] of parseSetCookieHeader(setCookie)) {
    store.set(name, attributes.value, toCookieOptions(attributes));
  }
}
