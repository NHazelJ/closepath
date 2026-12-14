"use server";

import { refresh } from "next/cache";

import { setSavedSchema } from "@/lib/validation/listings";
import {
  firstError,
  formField,
  runAction,
} from "@/server/actions/form-helpers";
import { type SaveListingResult, setListingSaved } from "@/server/listings";

/**
 * F1-AC7: save or unsave a listing. Validates (Zod), then the DAL checks that the user
 * is a homebuyer and writes only their own save (A01); then it refreshes the page.
 */

export type SaveActionResult =
  { ok: true; data: { saved: boolean } } | { ok: false; error: string };

const REFUSAL_MESSAGES: Record<
  Extract<SaveListingResult, { ok: false }>["reason"],
  string
> = {
  UNAUTHENTICATED: "Sign in to save homes.",
  FORBIDDEN: "Only homebuyers can save homes.",
  NOT_FOUND: "This home is no longer available.",
};

export async function setSaved(
  _previous: SaveActionResult | null,
  formData: FormData,
): Promise<SaveActionResult> {
  return runAction("listings.action_failed", async () => {
    const parsed = setSavedSchema.safeParse({
      listingId: formField(formData, "listingId"),
      save: formField(formData, "save"),
    });
    if (!parsed.success) {
      return { ok: false, error: firstError(parsed.error) } as const;
    }
    const result = await setListingSaved(
      parsed.data.listingId,
      parsed.data.save,
    );
    if (!result.ok) {
      return { ok: false, error: REFUSAL_MESSAGES[result.reason] } as const;
    }
    refresh();
    return { ok: true, data: { saved: result.saved } } as const;
  });
}
