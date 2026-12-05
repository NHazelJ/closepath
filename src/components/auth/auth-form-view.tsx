import Link from "next/link";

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
import { REDIRECT_PARAM, SIGN_IN_PATH, SIGN_UP_PATH } from "@/lib/auth/routes";
import type { AuthField, AuthFormState } from "@/lib/validation/auth";

/**
 * #11 presentational sign-in / sign-up form. No hooks and no data access, so it renders
 * the same on the server and in tests. SignInForm / SignUpForm wrap it with
 * useActionState(signInAction | signUpAction).
 *
 * SHARED INTERFACE (orchestrator). Implemented by the frontend worktree (#11).
 *
 * Required behavior (see auth-form-view.test.tsx):
 * - <form action={formAction} noValidate>, built from shadcn Card, Label, Input, Button.
 * - Fields with <label htmlFor> → <input id>:
 *     sign-up only: name  (id "name",     type text,     autoComplete "name")
 *     both:         email (id "email",    type email,    autoComplete "email")
 *     both:         password (id "password", type password,
 *                   autoComplete "current-password" (sign-in) / "new-password" (sign-up))
 * - Hidden input name="redirectTo" with the redirectTo prop.
 * - A field with errors gets aria-invalid="true" and aria-describedby="<id>-error",
 *   and the messages render in an element with id "<id>-error".
 * - A form-level error (state.ok === false) renders in role="alert".
 * - state.values refills name/email; the password input never gets a value.
 * - Submit button: "Sign in" / "Create account"; while pending it is disabled and
 *   reads "Signing in…" / "Creating account…".
 * - A link to the other page (sign-in ↔ sign-up) that keeps redirectTo in its query.
 * - All text renders as plain text (React escaping; no dangerouslySetInnerHTML).
 */
export type AuthFormMode = "sign-in" | "sign-up";

export type AuthFormViewProps = {
  mode: AuthFormMode;
  state: AuthFormState;
  pending: boolean;
  /** Already passed through safeRedirectPath() by the page. */
  redirectTo: string;
  formAction: (formData: FormData) => void;
};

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

type FieldProps = {
  id: AuthField;
  label: string;
  type: "text" | "email" | "password";
  autoComplete: string;
  errors: string[] | undefined;
  defaultValue?: string;
};

function Field({
  id,
  label,
  type,
  autoComplete,
  errors,
  defaultValue,
}: FieldProps) {
  const errorId = `${id}-error`;
  const hasErrors = errors !== undefined && errors.length > 0;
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
        aria-invalid={hasErrors ? true : undefined}
        aria-describedby={hasErrors ? errorId : undefined}
      />
      {hasErrors ? (
        <ul
          id={errorId}
          className="flex flex-col gap-1 text-sm text-destructive"
        >
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function AuthFormView({
  mode,
  state,
  pending,
  redirectTo,
  formAction,
}: AuthFormViewProps) {
  const copy = COPY[mode];
  const failure = state !== null && !state.ok ? state : null;
  const fieldErrors = failure?.fieldErrors;
  const values = state?.values;
  const switchHref = `${copy.switchPath}?${new URLSearchParams({
    [REDIRECT_PARAM]: redirectTo,
  }).toString()}`;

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
          {failure ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {failure.error}
            </p>
          ) : null}
          <input type="hidden" name={REDIRECT_PARAM} value={redirectTo} />
          {mode === "sign-up" ? (
            <Field
              id="name"
              label="Name"
              type="text"
              autoComplete="name"
              errors={fieldErrors?.name}
              defaultValue={values?.name}
            />
          ) : null}
          <Field
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            errors={fieldErrors?.email}
            defaultValue={values?.email}
          />
          <Field
            id="password"
            label="Password"
            type="password"
            autoComplete={copy.passwordAutoComplete}
            errors={fieldErrors?.password}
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
          className="font-medium text-foreground underline underline-offset-4 focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {copy.switchLabel}
        </Link>
      </CardFooter>
    </Card>
  );
}
