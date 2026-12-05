"use client";

import { useActionState } from "react";

import { AuthFormView } from "@/components/auth/auth-form-view";
import { signInAction } from "@/server/actions/auth";

export type SignInFormProps = { redirectTo: string };

/** #11 sign-in form: wires signInAction to the presentational view. */
export function SignInForm({ redirectTo }: SignInFormProps) {
  const [state, formAction, pending] = useActionState(signInAction, null);
  return (
    <AuthFormView
      mode="sign-in"
      state={state}
      pending={pending}
      redirectTo={redirectTo}
      formAction={formAction}
    />
  );
}
