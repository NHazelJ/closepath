import { errorDigest } from "@/lib/utils/error-digest";

type ErrorMessageProps = { error: unknown; retry: () => void };

/**
 * The body of the app's error pages (A10). It never shows the error message or
 * stack, only the digest, so a report can be matched to the server log.
 */
export function ErrorMessage({ error, retry }: ErrorMessageProps) {
  const digest = errorDigest(error);
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-zinc-600">
        Sorry, this page couldn&apos;t load. Please try again.
      </p>
      {digest ? (
        <p className="text-sm text-zinc-500">Error reference: {digest}</p>
      ) : null}
      <button
        type="button"
        onClick={() => retry()}
        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
      >
        Try again
      </button>
    </main>
  );
}
