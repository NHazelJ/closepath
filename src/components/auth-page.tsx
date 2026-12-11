import { redirect } from "next/navigation";
import { Suspense } from "react";

import {
  AuthForm,
  type AuthFormMode,
  AuthFormSkeleton,
} from "@/components/auth-form";
import { REDIRECT_PARAM, safeRedirectPath } from "@/lib/auth-rules";
import { getCurrentUser } from "@/server/auth";

type AuthPageProps = {
  mode: AuthFormMode;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** #11 the body of /sign-in and /sign-up. A signed-in user goes straight to redirectTo. */
export function AuthPage(props: AuthPageProps) {
  return (
    <main className="flex w-full justify-center">
      <Suspense fallback={<AuthFormSkeleton />}>
        <AuthPageForm {...props} />
      </Suspense>
    </main>
  );
}

/** Reads the request (search params, session), so it renders inside <Suspense> (ADR-11). */
async function AuthPageForm({ mode, searchParams }: AuthPageProps) {
  const redirectTo = safeRedirectPath((await searchParams)[REDIRECT_PARAM]);
  if ((await getCurrentUser()) !== null) redirect(redirectTo);
  return <AuthForm mode={mode} redirectTo={redirectTo} />;
}
