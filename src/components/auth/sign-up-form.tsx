"use client";

import { useActionState } from "react";

import { AuthFormView } from "@/components/auth/auth-form-view";
import { signUpAction } from "@/server/actions/auth";

export type SignUpFormProps = { redirectTo: string };

/** #11 sign-up form: wires signUpAction to the presentational view. */
export function SignUpForm({ redirectTo }: SignUpFormProps) {
  const [state, formAction, pending] = useActionState(signUpAction, null);
  return (
    <AuthFormView
      mode="sign-up"
      state={state}
      pending={pending}
      redirectTo={redirectTo}
      formAction={formAction}
    />
  );
}
