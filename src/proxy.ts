import { type NextRequest, NextResponse } from "next/server";

/**
 * #11 optimistic auth redirects ONLY (ADR-4). If a protected page (isProtectedPath) is
 * requested without a Better Auth session cookie, redirect to signInUrlFor(path + query).
 * It never checks roles and never reads the database: the DAL does the real checks.
 *
 * SHARED INTERFACE (orchestrator). Implemented by the backend worktree (#11), using
 * getSessionCookie() from "better-auth/cookies" for the cookie check.
 */
export function proxy(request: NextRequest): NextResponse {
  void request;
  return NextResponse.next();
}

export const config = {
  // Skip static files, images and the auth API itself.
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
