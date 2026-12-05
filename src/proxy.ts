import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

import { isProtectedPath, signInUrlFor } from "@/lib/auth/routes";

/**
 * #11 optimistic auth redirects ONLY (ADR-4). If a protected page (isProtectedPath) is
 * requested without a Better Auth session cookie, redirect to signInUrlFor(path + query).
 * It never checks roles and never reads the database: the DAL does the real checks.
 * A cookie that is present but forged or expired gets through here, and the DAL
 * (getCurrentUser) then treats the request as signed out.
 */
export function proxy(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  if (!isProtectedPath(pathname) || getSessionCookie(request) !== null) {
    return NextResponse.next();
  }
  return NextResponse.redirect(
    new URL(signInUrlFor(`${pathname}${search}`), request.url),
  );
}

export const config = {
  // Skip static files, images and the auth API itself.
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
