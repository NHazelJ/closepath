import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

export default function ListingNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold">Home not found</h1>
      <p className="text-muted-foreground">
        This listing doesn&apos;t exist or was removed.
      </p>
      <Link href="/listings" className={buttonVariants({ variant: "outline" })}>
        Search homes
      </Link>
    </main>
  );
}
