"use server";

import type { AuthFormState } from "@/lib/validation/auth";

/**
 * #11 sign-in, sign-up and sign-out Server Actions, used with useActionState.
 * Order (CLAUDE.md): validate with Zod → call Better Auth → set cookies (nextCookies) →
 * redirect. Failures return `{ ok: false, error, fieldErrors?, values? }`, never throw.
 *
 * SHARED INTERFACE (orchestrator). Implemented by the backend worktree (#11).
 * The frontend worktree imports these names and signatures only.
 *
 * FormData fields:
 *   signInAction: email, password, redirectTo (optional, hidden input)
 *   signUpAction: name, email, password, redirectTo (optional, hidden input)
 *
 * On success both redirect to safeRedirectPath(redirectTo). A failed sign-in always
 * gets the same generic error ("Wrong email or password."), so it does not reveal
 * which emails have accounts. Sign-up always creates a HOMEBUYER.
 */
export async function signInAction(
  previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  void previous;
  void formData;
  throw new Error("Not implemented (#11)");
}

export async function signUpAction(
  previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  void previous;
  void formData;
  throw new Error("Not implemented (#11)");
}

/** Ends the session and redirects to "/". */
export async function signOutAction(): Promise<void> {
  throw new Error("Not implemented (#11)");
}
