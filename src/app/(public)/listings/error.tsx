"use client";

import { Button } from "@/components/ui/button";

/** Error state for /listings and /listings/[id]. Never shows the raw error. */
export default function ListingsError({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground">
        We couldn&apos;t load homes right now. Please try again.
      </p>
      <Button type="button" size="lg" onClick={() => retry()}>
        Try again
      </Button>
    </main>
  );
}
