"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { z } from "zod";

import {
  type AuthFormMode,
  AuthFormView,
} from "@/components/auth/auth-form-view";
import { authClient } from "@/lib/auth-client";
import {
  type AuthFormState,
  signInSchema,
  signUpSchema,
} from "@/lib/validation/auth";

type FormValues = { name?: string; email?: string };

const EMAIL_TAKEN =
  "An account with this email already exists. Sign in instead.";

/** A text field from FormData; files and missing fields become "". */
function text(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value : "";
}

function invalid(error: z.ZodError, values: FormValues): AuthFormState {
  return {
    ok: false,
    error: "Please fix the highlighted fields.",
    fieldErrors: z.flattenError(error).fieldErrors,
    values,
  };
}

/** The message for a failed call. Sign-in never says which part was wrong. */
function failure(
  mode: AuthFormMode,
  error: { status: number; code?: string },
  values: FormValues,
): AuthFormState {
  if (error.status === 429) {
    return {
      ok: false,
      error: "Too many attempts. Please wait a minute and try again.",
      values,
    };
  }
  if (mode === "sign-in") {
    return { ok: false, error: "Wrong email or password.", values };
  }
  if (error.code?.startsWith("USER_ALREADY_EXISTS")) {
    return {
      ok: false,
      error: EMAIL_TAKEN,
      fieldErrors: { email: [EMAIL_TAKEN] },
      values,
    };
  }
  return {
    ok: false,
    error: "We couldn't create your account. Please try again.",
    values,
  };
}

export type AuthFormProps = { mode: AuthFormMode; redirectTo: string };

/**
 * #11 sign-in / sign-up form. Validates with the shared Zod schema for inline errors,
 * then calls Better Auth's client, which posts to /api/auth: the session cookie is set
 * there and the per-IP rate limit applies (A07). The server validates again.
 */
export function AuthForm({ mode, redirectTo }: AuthFormProps) {
  const router = useRouter();

  async function submit(
    _previous: AuthFormState,
    formData: FormData,
  ): Promise<AuthFormState> {
    const email = text(formData, "email");
    const password = text(formData, "password");

    if (mode === "sign-in") {
      const values = { email };
      const parsed = signInSchema.safeParse({ email, password });
      if (!parsed.success) return invalid(parsed.error, values);
      const { error } = await authClient.signIn.email(parsed.data);
      if (error) return failure(mode, error, values);
    } else {
      const values = { name: text(formData, "name"), email };
      const parsed = signUpSchema.safeParse({ ...values, password });
      if (!parsed.success) return invalid(parsed.error, values);
      const { error } = await authClient.signUp.email(parsed.data);
      if (error) return failure(mode, error, values);
    }

    router.push(redirectTo);
    router.refresh();
    return { ok: true, data: null };
  }

  const [state, formAction, pending] = useActionState(submit, null);
  return (
    <AuthFormView
      mode={mode}
      state={state}
      pending={pending}
      redirectTo={redirectTo}
      formAction={formAction}
    />
  );
}
