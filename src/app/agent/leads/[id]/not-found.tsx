import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

/** Shown for a missing lead and for another agent's lead alike, so ids reveal nothing (F2-AC1). */
export default function LeadNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold">Lead not found</h1>
      <p className="text-muted-foreground">
        This lead doesn&apos;t exist, or it isn&apos;t assigned to you.
      </p>
      <Link
        href="/agent/leads"
        className={buttonVariants({ variant: "outline" })}
      >
        Back to leads
      </Link>
    </main>
  );
}
