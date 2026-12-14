"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/server/auth";

/**
 * #11 sign-out. Sign-in and sign-up use Better Auth's client instead, so its rate limit
 * applies (ADR-3). nextCookies() clears the cookie; if sign-out fails, the session
 * expires on its own.
 */
export async function signOut(): Promise<void> {
  await auth.api.signOut({ headers: await headers() }).catch(() => undefined);
  redirect("/");
}
