import Link from "next/link";
import { Suspense } from "react";

import { UserNav } from "@/components/layout/user-nav";
import { signOutAction } from "@/server/actions/auth";
import { getCurrentUser } from "@/server/auth";

/**
 * #11 site header. The brand and links are static (prerendered shell); the account area
 * reads the session, so it streams in behind <Suspense> and is never cached (ADR-11).
 */
export function SiteHeader() {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4">
        <nav aria-label="Main" className="flex items-center gap-6">
          <Link
            href="/"
            className="rounded-sm text-lg font-semibold tracking-tight focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            ClosePath
          </Link>
          <Link
            href="/listings"
            className="rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Listings
          </Link>
        </nav>
        <Suspense fallback={<AccountFallback />}>
          <Account />
        </Suspense>
      </div>
    </header>
  );
}

async function Account() {
  const user = await getCurrentUser();
  return (
    <UserNav
      user={user && { name: user.name, role: user.role }}
      signOut={signOutAction}
    />
  );
}

function AccountFallback() {
  return (
    <div
      className="h-8 w-40 animate-pulse rounded-lg bg-muted"
      aria-hidden="true"
    />
  );
}
