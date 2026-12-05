import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

import { isProtectedPath, signInUrlFor } from "@/lib/auth-rules";

/**
 * #11 optimistic redirect only (ADR-4): a protected page without a session cookie goes
 * to sign-in. It never checks roles or the database; getCurrentUser does that.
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
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
