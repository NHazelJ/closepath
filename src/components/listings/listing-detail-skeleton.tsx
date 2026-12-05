/** Loading state for /listings/[id]. */
export function ListingDetailSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Loading home…</span>
      <div
        aria-hidden
        className="aspect-[3/2] w-full animate-pulse rounded-lg bg-zinc-100 lg:w-2/3"
      />
      <div
        aria-hidden
        className="h-8 w-1/2 animate-pulse rounded bg-zinc-100"
      />
      <div
        aria-hidden
        className="h-4 w-1/3 animate-pulse rounded bg-zinc-100"
      />
    </div>
  );
}
