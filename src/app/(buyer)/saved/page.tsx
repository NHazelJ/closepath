import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ListingsSkeleton } from "@/components/listings/listings-skeleton";
import { SavedListingsView } from "@/components/listings/saved-listings";
import { buttonVariants } from "@/components/ui/button";
import { signInUrlFor } from "@/lib/auth-rules";
import type { ListingSummary } from "@/lib/domain/listing-search";
import { ForbiddenError, UnauthenticatedError } from "@/server/auth";
import { listSavedListings } from "@/server/listings";

export const metadata: Metadata = {
  title: "Saved homes | ClosePath",
};

/** F1-AC7: the signed-in homebuyer's saved homes. */
export default function SavedPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Saved homes</h1>
      {/* Per-user data, read behind Suspense and never cached (ADR-11). */}
      <Suspense fallback={<ListingsSkeleton />}>
        <SavedContent />
      </Suspense>
    </main>
  );
}

async function SavedContent() {
  let listings: ListingSummary[];
  try {
    listings = await listSavedListings();
  } catch (error) {
    // The proxy usually redirects signed-out visitors before this (ADR-4).
    if (error instanceof UnauthenticatedError) redirect(signInUrlFor("/saved"));
    if (error instanceof ForbiddenError) return <NotABuyer />;
    throw error;
  }
  return <SavedListingsView listings={listings} />;
}

function NotABuyer() {
  return (
    <section className="flex flex-col items-start gap-3">
      <p className="text-muted-foreground">
        Saved homes are for homebuyer accounts.
      </p>
      <Link href="/listings" className={buttonVariants({ variant: "outline" })}>
        Search homes
      </Link>
    </section>
  );
}
