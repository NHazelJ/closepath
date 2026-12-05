import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthFormSkeleton } from "@/components/auth/auth-form-skeleton";
import { AuthForm } from "@/components/auth/auth-form";
import { REDIRECT_PARAM, safeRedirectPath } from "@/lib/auth/routes";
import { getCurrentUser } from "@/server/auth";

export const metadata: Metadata = { title: "Create an account · ClosePath" };

export default function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  return (
    <Suspense fallback={<AuthFormSkeleton />}>
      <SignUpContent searchParams={searchParams} />
    </Suspense>
  );
}

/** Reads the request (search params, session), so it renders inside <Suspense> (ADR-11). */
async function SignUpContent({
  searchParams,
}: Pick<PageProps<"/sign-up">, "searchParams">) {
  const redirectTo = safeRedirectPath((await searchParams)[REDIRECT_PARAM]);
  if ((await getCurrentUser()) !== null) {
    redirect(redirectTo);
  }
  return <AuthForm mode="sign-up" redirectTo={redirectTo} />;
}
