"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { safeRedirectPath } from "@/lib/auth/routes";
import {
  type AuthFormState,
  signInSchema,
  signUpSchema,
} from "@/lib/validation/auth";
import { applyAuthCookies, postToAuthHandler } from "@/server/auth-request";
import { auth } from "@/server/better-auth";

/**
 * #11 sign-in, sign-up and sign-out Server Actions, used with useActionState.
 * Order (CLAUDE.md): validate with Zod → call Better Auth → set cookies → redirect.
 * Failures return `{ ok: false, error, fieldErrors?, values? }`, never throw.
 *
 * FormData fields:
 *   signInAction: email, password, redirectTo (optional, hidden input)
 *   signUpAction: name, email, password, redirectTo (optional, hidden input)
 *
 * On success both redirect to safeRedirectPath(redirectTo). A failed sign-in always
 * gets the same generic error ("Wrong email or password."), so it does not reveal
 * which emails have accounts. Sign-up always creates a HOMEBUYER.
 *
 * Sign-in and sign-up go through Better Auth's HTTP handler (postToAuthHandler), not
 * auth.api, because only the handler applies the per-IP rate limit (A07).
 */

const SIGN_IN_FAILED = "Wrong email or password.";
const SIGN_UP_FAILED = "We couldn't create your account. Please try again.";
const RATE_LIMITED = "Too many attempts. Please wait a minute and try again.";
const INVALID_FIELDS = "Please fix the highlighted fields.";

/** A text field from FormData; files and missing fields become "". */
function text(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value : "";
}

/** The client details Better Auth uses for rate limiting and the session row. */
async function clientOf() {
  const requestHeaders = await headers();
  return {
    forwardedFor: requestHeaders.get("x-forwarded-for"),
    userAgent: requestHeaders.get("user-agent"),
  };
}

/** Better Auth's error code from a failed response body, if any. */
async function errorCode(response: Response): Promise<string | undefined> {
  const body: unknown = await response.json().catch(() => null);
  const parsed = z.object({ code: z.string() }).safeParse(body);
  return parsed.success ? parsed.data.code : undefined;
}

export async function signInAction(
  previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  void previous;
  const values = { email: text(formData, "email") };
  const parsed = signInSchema.safeParse({
    email: values.email,
    password: text(formData, "password"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: INVALID_FIELDS,
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const response = await postToAuthHandler(
    "/sign-in/email",
    parsed.data,
    await clientOf(),
  );
  if (!response.ok) {
    const error = response.status === 429 ? RATE_LIMITED : SIGN_IN_FAILED;
    return { ok: false, error, values };
  }
  await applyAuthCookies(response);
  // redirect() throws, so it stays outside any try/catch.
  redirect(safeRedirectPath(formData.get("redirectTo")));
}

export async function signUpAction(
  previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  void previous;
  const values = {
    name: text(formData, "name"),
    email: text(formData, "email"),
  };
  const parsed = signUpSchema.safeParse({
    ...values,
    password: text(formData, "password"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: INVALID_FIELDS,
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  // Only name, email and password are sent: the role always defaults to HOMEBUYER.
  const response = await postToAuthHandler(
    "/sign-up/email",
    parsed.data,
    await clientOf(),
  );
  if (!response.ok) {
    if (response.status === 429)
      return { ok: false, error: RATE_LIMITED, values };
    const code = await errorCode(response);
    if (code?.startsWith("USER_ALREADY_EXISTS")) {
      const taken =
        "An account with this email already exists. Sign in instead.";
      return {
        ok: false,
        error: taken,
        fieldErrors: { email: [taken] },
        values,
      };
    }
    return { ok: false, error: SIGN_UP_FAILED, values };
  }
  await applyAuthCookies(response);
  redirect(safeRedirectPath(formData.get("redirectTo")));
}

/** Ends the session and redirects to "/". */
export async function signOutAction(): Promise<void> {
  // nextCookies() clears the session cookie. A failed sign-out still leaves the
  // user on the home page; their session then expires on its own.
  await auth.api.signOut({ headers: await headers() }).catch(() => undefined);
  redirect("/");
}
