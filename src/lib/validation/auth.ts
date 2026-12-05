/**
 * #11 Zod schemas for the sign-in and sign-up forms. The Server Actions parse FormData
 * with these on the server (A05); the forms may reuse them on the client.
 *
 * SHARED INTERFACE (orchestrator). Implemented by the frontend worktree (#11):
 * replace each `z.custom(() => false)` placeholder with the real schema, keeping
 * the exported names and inferred types.
 */
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";

/** Better Auth's defaults; the sign-up schema enforces the same bounds. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const NAME_MAX_LENGTH = 100;

export type AuthField = "name" | "email" | "password";

/** Email trimmed and lowercased. Password kept exactly as typed (never trimmed). */
export type SignInInput = { email: string; password: string };
export type SignUpInput = { name: string; email: string; password: string };

/**
 * sign-in: email must be a valid address; password must be non-empty and at most
 * PASSWORD_MAX_LENGTH (no minimum, so old/short passwords still get a normal "wrong
 * email or password" answer instead of a validation error).
 */
export const signInSchema: z.ZodType<SignInInput, unknown> =
  z.custom<SignInInput>(() => false);

/**
 * sign-up: name trimmed, 1..NAME_MAX_LENGTH; email as above; password
 * PASSWORD_MIN_LENGTH..PASSWORD_MAX_LENGTH. No `role` field: sign-up is always HOMEBUYER.
 */
export const signUpSchema: z.ZodType<SignUpInput, unknown> =
  z.custom<SignUpInput>(() => false);

/**
 * What the sign-in/sign-up actions return to useActionState.
 * `null` is the initial state. On failure, `values` refills the form (never the password).
 * On success the action redirects, so `{ ok: true }` is rarely seen by the form.
 */
export type AuthFormState =
  | (ActionResult<null, AuthField> & {
      values?: { name?: string; email?: string };
    })
  | null;
