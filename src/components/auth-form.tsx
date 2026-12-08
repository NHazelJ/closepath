"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import {
  type AuthField,
  type AuthFormState,
  REDIRECT_PARAM,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
  signInSchema,
  signUpSchema,
} from "@/lib/auth-rules";

export type AuthFormMode = "sign-in" | "sign-up";

const COPY = {
  "sign-in": {
    title: "Sign in",
    description: "Welcome back. Sign in to your ClosePath account.",
    submit: "Sign in",
    pending: "Signing in…",
    switchPrompt: "New to ClosePath?",
    switchLabel: "Create an account",
    switchPath: SIGN_UP_PATH,
    passwordAutoComplete: "current-password",
  },
  "sign-up": {
    title: "Create an account",
    description: "Save homes and request showings with a free account.",
    submit: "Create account",
    pending: "Creating account…",
    switchPrompt: "Already have an account?",
    switchLabel: "Sign in",
    switchPath: SIGN_IN_PATH,
    passwordAutoComplete: "new-password",
  },
} as const;

const EMAIL_TAKEN =
  "An account with this email already exists. Sign in instead.";

/** A text field from FormData; files and missing fields become "". */
function text(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value : "";
}

/** The message for a failed Better Auth call. Sign-in never says which part was wrong. */
function failureMessage(
  mode: AuthFormMode,
  error: { status: number; code?: string },
): Pick<NonNullable<AuthFormState>, "error" | "fieldErrors"> {
  if (error.status === 429) {
    return { error: "Too many attempts. Please wait a minute and try again." };
  }
  if (mode === "sign-in") return { error: "Wrong email or password." };
  if (error.code?.startsWith("USER_ALREADY_EXISTS")) {
    return { error: EMAIL_TAKEN, fieldErrors: { email: [EMAIL_TAKEN] } };
  }
  return { error: "We couldn't create your account. Please try again." };
}

/**
 * #11 sign-in / sign-up form. Validates with the shared Zod schema for inline errors,
 * then calls Better Auth's client, which posts to /api/auth: Better Auth sets the
 * session cookie there and applies the rate limit (A07).
 */
export function AuthForm({
  mode,
  redirectTo,
}: {
  mode: AuthFormMode;
  redirectTo: string;
}) {
  const router = useRouter();

  async function submit(
    _previous: AuthFormState,
    formData: FormData,
  ): Promise<AuthFormState> {
    const values = {
      email: text(formData, "email"),
      ...(mode === "sign-up" && { name: text(formData, "name") }),
    };
    const input = { ...values, password: text(formData, "password") };

    const invalid = (error: z.ZodError): AuthFormState => ({
      error: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(error).fieldErrors,
      values,
    });

    let result;
    if (mode === "sign-in") {
      const parsed = signInSchema.safeParse(input);
      if (!parsed.success) return invalid(parsed.error);
      result = await authClient.signIn.email(parsed.data);
    } else {
      const parsed = signUpSchema.safeParse(input);
      if (!parsed.success) return invalid(parsed.error);
      result = await authClient.signUp.email(parsed.data);
    }
    if (result.error) return { ...failureMessage(mode, result.error), values };

    router.push(redirectTo);
    router.refresh();
    return null;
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

export type AuthFormViewProps = {
  mode: AuthFormMode;
  state: AuthFormState;
  pending: boolean;
  redirectTo: string;
  formAction: (formData: FormData) => void;
};

/** The form's markup, with no hooks, so tests can render it on the server. */
export function AuthFormView({
  mode,
  state,
  pending,
  redirectTo,
  formAction,
}: AuthFormViewProps) {
  const copy = COPY[mode];
  const switchHref = `${copy.switchPath}?${new URLSearchParams({
    [REDIRECT_PARAM]: redirectTo,
  })}`;

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>
          <h1 className="text-xl font-semibold">{copy.title}</h1>
        </CardTitle>
        <CardDescription>{copy.description}</CardDescription>
      </CardHeader>
      <form action={formAction} noValidate>
        <CardContent className="flex flex-col gap-4">
          {state ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {state.error}
            </p>
          ) : null}
          <input type="hidden" name={REDIRECT_PARAM} value={redirectTo} />
          {mode === "sign-up" ? (
            <Field
              id="name"
              label="Name"
              type="text"
              autoComplete="name"
              state={state}
            />
          ) : null}
          <Field
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            state={state}
          />
          <Field
            id="password"
            label="Password"
            type="password"
            autoComplete={copy.passwordAutoComplete}
            state={state}
          />
          <Button type="submit" size="lg" disabled={pending} className="w-full">
            {pending ? copy.pending : copy.submit}
          </Button>
        </CardContent>
      </form>
      <CardFooter className="justify-center gap-1 text-sm text-muted-foreground">
        {copy.switchPrompt}
        <Link
          href={switchHref}
          className="font-medium text-foreground underline underline-offset-4"
        >
          {copy.switchLabel}
        </Link>
      </CardFooter>
    </Card>
  );
}

function Field({
  id,
  label,
  type,
  autoComplete,
  state,
}: {
  id: AuthField;
  label: string;
  type: "text" | "email" | "password";
  autoComplete: string;
  state: AuthFormState;
}) {
  const errors = state?.fieldErrors?.[id];
  const errorId = `${id}-error`;
  // The password is never refilled.
  const defaultValue = id === "password" ? undefined : state?.values?.[id];
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={id}
        type={type}
        autoComplete={autoComplete}
        required
        defaultValue={defaultValue}
        aria-invalid={errors ? true : undefined}
        aria-describedby={errors ? errorId : undefined}
      />
      {errors ? (
        <ul id={errorId} className="text-sm text-destructive">
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Placeholder while an auth page loads. */
export function AuthFormSkeleton() {
  return (
    <Card className="w-full max-w-sm" aria-busy="true">
      <CardHeader>
        <p className="sr-only" role="status">
          Loading…
        </p>
        <div className="h-6 w-32 animate-pulse rounded bg-muted" />
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="h-14 animate-pulse rounded bg-muted" />
        <div className="h-14 animate-pulse rounded bg-muted" />
        <div className="h-9 animate-pulse rounded bg-muted" />
      </CardContent>
    </Card>
  );
}
