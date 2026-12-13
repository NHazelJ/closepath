import type { Metadata } from "next";
import Link from "next/link";

import { PageMessage } from "@/components/page-message";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Page not found | ClosePath",
};

const LINK = buttonVariants({ variant: "outline" });

/** App-wide not-found page. */
export default function NotFound() {
  return (
    <PageMessage
      title="Page not found"
      description="We couldn't find that page. It may have moved or never existed."
    >
      <nav aria-label="Where to go next" className="flex gap-3">
        <Link href="/" className={LINK}>
          Home
        </Link>
        <Link href="/listings" className={LINK}>
          Search homes
        </Link>
      </nav>
    </PageMessage>
  );
}
