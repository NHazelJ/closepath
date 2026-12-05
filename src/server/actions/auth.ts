"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/server/better-auth";

/**
 * #11 sign-out. Sign-in and sign-up are not Server Actions: the forms use Better Auth's
 * client (src/lib/auth-client.ts), because Better Auth only rate-limits requests that
 * reach its /api/auth handler, never server-side `auth.api` calls (A07).
 *
 * Sign-out needs no rate limit, so it uses the documented Server Action pattern:
 * auth.api.signOut, with the nextCookies() plugin clearing the session cookie.
 */
export async function signOutAction(): Promise<void> {
  // A failed sign-out still lands on the home page; the session then expires on its own.
  await auth.api.signOut({ headers: await headers() }).catch(() => undefined);
  redirect("/");
}
