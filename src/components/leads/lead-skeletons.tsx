/** Loading state for /agent/leads: the call list, the filters and the table. */
export function LeadsSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Loading leads…</span>
      <div aria-hidden className="h-48 animate-pulse rounded-xl bg-muted" />
      <div aria-hidden className="h-20 animate-pulse rounded-xl bg-muted" />
      <div aria-hidden className="h-72 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

/** Loading state for /agent/leads/[id]: the summary, the timeline and the forms. */
export function LeadDetailSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="grid gap-6 lg:grid-cols-[2fr_1fr]"
    >
      <span className="sr-only">Loading lead…</span>
      <div className="flex flex-col gap-6">
        <div aria-hidden className="h-40 animate-pulse rounded-xl bg-muted" />
        <div aria-hidden className="h-72 animate-pulse rounded-xl bg-muted" />
      </div>
      <div aria-hidden className="h-96 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
