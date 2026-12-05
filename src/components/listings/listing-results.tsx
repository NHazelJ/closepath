import Image from "next/image";
import Link from "next/link";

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
      <h2 id="results-heading" className="text-sm text-zinc-600">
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
    <section
      aria-labelledby="no-results-heading"
      className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-zinc-300 p-8"
    >
      <h2 id="no-results-heading" className="text-lg font-semibold">
        No homes match your search.
      </h2>
      <p className="text-sm text-zinc-600">
        Try a wider price range or fewer filters.
      </p>
      <Link
        href="/listings"
        className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
      >
        Clear filters
      </Link>
    </section>
  );
}

function ListingCard({ listing }: { listing: ListingSummary }) {
  return (
    <Link
      href={`/listings/${listing.id}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
    >
      <div className="relative aspect-[3/2] bg-zinc-100">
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
      <div className="flex flex-col gap-1 p-4">
        <p className="text-xl font-semibold">{formatPrice(listing.price)}</p>
        <p className="text-sm text-zinc-700">
          {pluralize(listing.beds, "bed", "beds")} ·{" "}
          {pluralize(listing.baths, "bath", "baths")} ·{" "}
          {formatNumber(listing.sqft)} sq ft
        </p>
        <p className="text-sm group-hover:underline">{listing.address}</p>
        <p className="text-sm text-zinc-600">{listing.city}</p>
      </div>
    </Link>
  );
}

function Pagination({ result, query }: ListingResultsProps) {
  if (result.pageCount <= 1) return null;
  const linkClass =
    "rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100";
  return (
    <nav aria-label="Pagination" className="flex items-center gap-4">
      {result.page > 1 ? (
        <Link href={listingsHref(query, result.page - 1)} className={linkClass}>
          Previous
        </Link>
      ) : null}
      <p className="text-sm text-zinc-600">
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
