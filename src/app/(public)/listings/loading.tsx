import { ListingsSkeleton } from "@/components/listings/listings-skeleton";

export default function Loading() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Homes for sale</h1>
      <ListingsSkeleton />
    </main>
  );
}
