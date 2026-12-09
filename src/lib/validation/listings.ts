import { z } from "zod";

/** A listing id from a form; anything else reads as "missing" (F1-AC7, F1-AC8). */
export const listingIdSchema = z
  .string({ error: "Missing listing." })
  .min(1, "Missing listing.")
  .max(100, "Missing listing.");

/** F1-AC7: save ("true") or unsave ("false") one listing. */
export const setSavedSchema = z.object({
  listingId: listingIdSchema,
  save: z
    .enum(["true", "false"], { error: "Choose save or unsave." })
    .transform((value) => value === "true"),
});
