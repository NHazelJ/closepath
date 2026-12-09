import Link from "next/link";

import { ListingCard } from "@/components/listings/listing-results";
import { buttonVariants } from "@/components/ui/button";
import { signInUrlFor } from "@/lib/auth-rules";
import type { ListingSummary } from "@/lib/domain/listing-search";
import { pluralize } from "@/lib/utils/format";

/** F1-AC7: /saved, the homebuyer's saved homes as listing cards, newest first. */
export function SavedListingsView({
  listings,
}: {
  listings: readonly ListingSummary[];
}) {
  if (listings.length === 0) {
    return (
      <section className="flex flex-col items-start gap-3">
        <p className="text-muted-foreground">
          You haven&apos;t saved any homes yet.
        </p>
        <Link
          href="/listings"
          className={buttonVariants({ variant: "outline" })}
        >
          Search homes
        </Link>
      </section>
    );
  }
  return (
    <section aria-labelledby="saved-count" className="flex flex-col gap-6">
      <h2 id="saved-count" className="text-sm text-muted-foreground">
        {pluralize(listings.length, "saved home", "saved homes")}
      </h2>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {listings.map((listing) => (
          <li key={listing.id}>
            <ListingCard listing={listing} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** F1-AC7: a visitor's "Save" goes to sign-in, then back to this listing. */
export function SaveSignInLink({ listingId }: { listingId: string }) {
  return (
    <Link
      href={signInUrlFor(`/listings/${listingId}`)}
      className={buttonVariants({ variant: "outline" })}
    >
      Save
    </Link>
  );
}
