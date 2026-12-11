import Image from "next/image";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

import type {
  ListingQuery,
  ListingSearchResult,
  ListingSummary,
} from "@/lib/domain/listing-search";
import { formatNumber, formatPrice, pluralize } from "@/lib/utils/format";
import { listingsHref } from "@/lib/utils/listing-search-url";

type ListingResultsProps = {
  result: ListingSearchResult;
  query: ListingQuery;
};

/** F1-AC1: one page of listing cards, with the count and pagination (F1-AC4 when empty). */
export function ListingResults({ result, query }: ListingResultsProps) {
  if (result.isEmpty) return <NoResults />;
  return (
    <section aria-labelledby="results-heading" className="flex flex-col gap-6">
      <h2 id="results-heading" className="text-sm text-muted-foreground">
        {pluralize(result.total, "home", "homes")}
      </h2>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {result.items.map((listing) => (
          <li key={listing.id}>
            <ListingCard listing={listing} />
          </li>
        ))}
      </ul>
      <Pagination result={result} query={query} />
    </section>
  );
}

/** F1-AC4: nothing matched the filters. */
function NoResults() {
  return (
    <Card
      role="region"
      aria-labelledby="no-results-heading"
      className="items-start gap-3 border border-dashed border-border px-8 py-8 ring-0"
    >
      <h2 id="no-results-heading" className="text-lg font-semibold">
        No homes match your search.
      </h2>
      <p className="text-sm text-muted-foreground">
        Try a wider price range or fewer filters.
      </p>
      <Link href="/listings" className={buttonVariants({ variant: "outline" })}>
        Clear filters
      </Link>
    </Card>
  );
}

export function ListingCard({ listing }: { listing: ListingSummary }) {
  return (
    <Link
      href={`/listings/${listing.id}`}
      className="group block h-full rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Card className="h-full pt-0 transition-shadow group-hover:ring-foreground/25">
        <div className="relative aspect-[3/2] bg-muted">
          {listing.photoUrl ? (
            <Image
              src={listing.photoUrl}
              alt={`Photo of ${listing.address}`}
              fill
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover"
            />
          ) : null}
        </div>
        <CardContent className="flex flex-col gap-1">
          <p className="text-xl font-semibold">{formatPrice(listing.price)}</p>
          <p className="text-sm text-foreground/80">
            {pluralize(listing.beds, "bed", "beds")} ·{" "}
            {pluralize(listing.baths, "bath", "baths")} ·{" "}
            {formatNumber(listing.sqft)} sq ft
          </p>
          <p className="text-sm group-hover:underline">{listing.address}</p>
          <p className="text-sm text-muted-foreground">{listing.city}</p>
        </CardContent>
      </Card>
    </Link>
  );
}

function Pagination({ result, query }: ListingResultsProps) {
  if (result.pageCount <= 1) return null;
  const linkClass = buttonVariants({ variant: "outline" });
  return (
    <nav aria-label="Pagination" className="flex items-center gap-4">
      {result.page > 1 ? (
        <Link href={listingsHref(query, result.page - 1)} className={linkClass}>
          Previous
        </Link>
      ) : null}
      <p className="text-sm text-muted-foreground">
        Page {result.page} of {result.pageCount}
      </p>
      {result.page < result.pageCount ? (
        <Link href={listingsHref(query, result.page + 1)} className={linkClass}>
          Next
        </Link>
      ) : null}
    </nav>
  );
}
