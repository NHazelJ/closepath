import { Button } from "@/components/ui/button";
import type { SaveActionResult } from "@/server/actions/listings";

export type SaveListingButtonViewProps = {
  listingId: string;
  saved: boolean;
  result: SaveActionResult | null;
  pending: boolean;
  action: (formData: FormData) => void;
};

/**
 * F1-AC7: the Save toggle for a signed-in homebuyer. A pure view, so it can be tested
 * without a browser; SaveListingPanel (save-listing-panel.tsx) wires it to the action.
 * `saved` comes from the server, which re-renders the page after each change.
 */
export function SaveListingButtonView({
  listingId,
  saved,
  result,
  pending,
  action,
}: SaveListingButtonViewProps) {
  return (
    <form action={action} className="flex flex-col items-start gap-1">
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="save" value={saved ? "false" : "true"} />
      <Button
        type="submit"
        variant={saved ? "secondary" : "outline"}
        aria-pressed={saved}
        disabled={pending}
      >
        {pending ? "Saving…" : saved ? "Saved" : "Save"}
      </Button>
      {result !== null && !result.ok ? (
        <p role="alert" className="text-sm text-destructive">
          {result.error}
        </p>
      ) : null}
    </form>
  );
}
