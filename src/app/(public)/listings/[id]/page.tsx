import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ListingDetailSkeleton } from "@/components/listings/listing-detail-skeleton";
import { ListingDetailView } from "@/components/listings/listing-detail";
import { RequestInfoPanel } from "@/components/listings/request-info-panel";
import { getListingDetail } from "@/server/listings";

export const metadata: Metadata = {
  title: "Listing | ClosePath",
};

export default function ListingPage({ params }: PageProps<"/listings/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <Link
        href="/listings"
        className="self-start rounded-sm text-sm underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Back to search
      </Link>
      <Suspense fallback={<ListingDetailSkeleton />}>
        <ListingContent params={params} />
      </Suspense>
    </main>
  );
}

async function ListingContent({
  params,
}: Pick<PageProps<"/listings/[id]">, "params">) {
  const { id } = await params;
  const listing = await getListingDetail(id);
  if (listing === null) notFound();
  return (
    <ListingDetailView
      listing={listing}
      requestInfoForm={<RequestInfoPanel listingId={listing.id} />}
    />
  );
}
