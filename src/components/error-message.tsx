import { PageMessage } from "@/components/page-message";
import { Button } from "@/components/ui/button";
import { errorDigest } from "@/lib/utils/error-digest";

type ErrorMessageProps = { error: unknown; retry: () => void };

/**
 * The body of the app's error pages (A10). It never shows the error message or
 * stack, only the digest, so a report can be matched to the server log.
 */
export function ErrorMessage({ error, retry }: ErrorMessageProps) {
  const digest = errorDigest(error);
  return (
    <PageMessage
      title="Something went wrong"
      description="Sorry, this page couldn't load. Please try again."
    >
      {digest ? (
        <p className="text-sm text-muted-foreground">
          Error reference: {digest}
        </p>
      ) : null}
      <Button type="button" onClick={() => retry()}>
        Try again
      </Button>
    </PageMessage>
  );
}
