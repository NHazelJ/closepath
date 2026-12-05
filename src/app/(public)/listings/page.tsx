import type { Metadata } from "next";
import { Suspense } from "react";

import { ListingResults } from "@/components/listings/listing-results";
import { ListingsSkeleton } from "@/components/listings/listings-skeleton";
import { findListings } from "@/server/listings";

export const metadata: Metadata = {
  title: "Homes for sale | ClosePath",
};

export default function ListingsPage({ searchParams }: PageProps<"/listings">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Homes for sale</h1>
      <Suspense fallback={<ListingsSkeleton />}>
        <ListingSearch searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ListingSearch({
  searchParams,
}: Pick<PageProps<"/listings">, "searchParams">) {
  const { result, query } = await findListings(await searchParams);
  return <ListingResults result={result} query={query} />;
}
