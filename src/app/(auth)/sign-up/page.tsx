import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthForm, AuthFormSkeleton } from "@/components/auth-form";
import { REDIRECT_PARAM, safeRedirectPath } from "@/lib/auth-rules";
import { getCurrentUser } from "@/server/auth";

export const metadata: Metadata = { title: "Create an account · ClosePath" };

export default function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <Suspense fallback={<AuthFormSkeleton />}>
        <SignUpForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** Reads the request (search params, session), so it renders inside <Suspense> (ADR-11). */
async function SignUpForm({
  searchParams,
}: Pick<PageProps<"/sign-up">, "searchParams">) {
  const redirectTo = safeRedirectPath((await searchParams)[REDIRECT_PARAM]);
  if ((await getCurrentUser()) !== null) redirect(redirectTo);
  return <AuthForm mode="sign-up" redirectTo={redirectTo} />;
}
