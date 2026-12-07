"use client";

import { Button } from "@/components/ui/button";

/** Error state for /agent/leads and /agent/leads/[id]. Never shows the raw error (A10). */
export default function LeadsError({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground">
        We couldn&apos;t load your leads right now. Please try again.
      </p>
      <Button type="button" size="lg" onClick={() => retry()}>
        Try again
      </Button>
    </main>
  );
}
