import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import type { Role } from "@/lib/auth-rules";
import { auth, getCurrentUser } from "@/server/auth";

const ROLE_LABEL: Record<Role, string> = {
  HOMEBUYER: "Homebuyer",
  AGENT: "Agent",
  BROKER: "Broker",
};

const ROLE_HOME: Record<Role, { href: string; label: string }> = {
  HOMEBUYER: { href: "/saved", label: "Saved homes" },
  AGENT: { href: "/agent/leads", label: "My leads" },
  BROKER: { href: "/broker", label: "Dashboard" },
};

/**
 * #11 site header. The brand and links are static; the account area reads the session,
 * so it streams in behind <Suspense> and is never cached (ADR-11).
 */
export function SiteHeader() {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4">
        <nav aria-label="Main" className="flex items-center gap-6">
          <Link href="/" className="text-lg font-semibold tracking-tight">
            ClosePath
          </Link>
          <Link
            href="/listings"
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Listings
          </Link>
        </nav>
        <Suspense
          fallback={
            <div className="h-8 w-40 animate-pulse rounded-lg bg-muted" />
          }
        >
          <Account />
        </Suspense>
      </div>
    </header>
  );
}

async function signOut() {
  "use server";
  // nextCookies() clears the cookie. If sign-out fails, the session expires on its own.
  await auth.api.signOut({ headers: await headers() }).catch(() => undefined);
  redirect("/");
}

async function Account() {
  const user = await getCurrentUser();

  if (user === null) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/sign-in" className={buttonVariants({ variant: "ghost" })}>
          Sign in
        </Link>
        <Link href="/sign-up" className={buttonVariants()}>
          Sign up
        </Link>
      </div>
    );
  }

  const home = ROLE_HOME[user.role];
  return (
    <div className="flex items-center gap-3">
      <Link href={home.href} className={buttonVariants({ variant: "ghost" })}>
        {home.label}
      </Link>
      <p className="flex max-w-40 flex-col text-right leading-tight">
        <span className="truncate text-sm font-medium">{user.name}</span>
        <span className="text-xs text-muted-foreground">
          {ROLE_LABEL[user.role]}
        </span>
      </p>
      <form action={signOut}>
        <Button type="submit" variant="outline">
          Sign out
        </Button>
      </form>
    </div>
  );
}
