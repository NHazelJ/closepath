/** Loading state for the listing grid. */
export function ListingsSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Loading homes…</span>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <li
            key={i}
            className="h-72 animate-pulse rounded-lg border border-zinc-200 bg-zinc-100"
          />
        ))}
      </ul>
    </div>
  );
}
