import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthFormSkeleton } from "@/components/auth/auth-form-skeleton";
import { AuthForm } from "@/components/auth/auth-form";
import { REDIRECT_PARAM, safeRedirectPath } from "@/lib/auth/routes";
import { getCurrentUser } from "@/server/auth";

export const metadata: Metadata = { title: "Sign in · ClosePath" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <Suspense fallback={<AuthFormSkeleton />}>
      <SignInContent searchParams={searchParams} />
    </Suspense>
  );
}

/** Reads the request (search params, session), so it renders inside <Suspense> (ADR-11). */
async function SignInContent({
  searchParams,
}: Pick<PageProps<"/sign-in">, "searchParams">) {
  const redirectTo = safeRedirectPath((await searchParams)[REDIRECT_PARAM]);
  if ((await getCurrentUser()) !== null) {
    redirect(redirectTo);
  }
  return <AuthForm mode="sign-in" redirectTo={redirectTo} />;
}
