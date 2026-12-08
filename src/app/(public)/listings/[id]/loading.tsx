import { ListingDetailSkeleton } from "@/components/listings/listing-detail-skeleton";

export default function Loading() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <ListingDetailSkeleton />
    </main>
  );
}
