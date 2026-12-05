import Link from "next/link";

export default function ListingNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold">Home not found</h1>
      <p className="text-zinc-600">
        This listing doesn&apos;t exist or was removed.
      </p>
      <Link
        href="/listings"
        className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
      >
        Search homes
      </Link>
    </main>
  );
}
