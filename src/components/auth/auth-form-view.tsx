import type { AuthFormState } from "@/lib/validation/auth";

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

export function AuthFormView(props: AuthFormViewProps) {
  void props;
  return null;
}
