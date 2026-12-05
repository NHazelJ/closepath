import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found | ClosePath",
};

const LINK =
  "rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900";

/** App-wide not-found page. */
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-zinc-600">
        We couldn&apos;t find that page. It may have moved or never existed.
      </p>
      <nav aria-label="Where to go next" className="flex gap-3">
        <Link href="/" className={LINK}>
          Home
        </Link>
        <Link href="/listings" className={LINK}>
          Search homes
        </Link>
      </nav>
    </main>
  );
}
