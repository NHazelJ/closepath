import { z } from "zod";

import type { LeadSearch } from "@/lib/domain/lead-list";
import { LEAD_STATUSES } from "@/lib/domain/lead-scoring";
import type { RawSearchParams } from "@/lib/validation/listing-search";

const SEARCH_MAX_LENGTH = 100;
const NOTE_MAX_LENGTH = 2_000;

// ---------------------------------------------------------------------------
// F2-AC2: /agent/leads search params. Bad values are ignored with a warning.
// ---------------------------------------------------------------------------

const statusSchema = z.enum(LEAD_STATUSES);
const searchSchema = z.string().max(SEARCH_MAX_LENGTH);

export type LeadSearchParseResult = { search: LeadSearch; warnings: string[] };

const isBlank = (value: string | string[] | undefined) =>
  value === undefined || (typeof value === "string" && value.trim() === "");

export function parseLeadSearchParams(
  raw: RawSearchParams,
): LeadSearchParseResult {
  const search: LeadSearch = {};
  const warnings: string[] = [];

  if (!isBlank(raw.status)) {
    const status = statusSchema.safeParse(raw.status);
    if (status.success) search.status = status.data;
    else warnings.push("Unknown status, so it was ignored.");
  }

  if (!isBlank(raw.q)) {
    const q = typeof raw.q === "string" ? raw.q.trim() : raw.q;
    const parsed = searchSchema.safeParse(q);
    if (parsed.success) search.q = parsed.data;
    else if (typeof q === "string")
      warnings.push("Search was too long, so it was ignored.");
    else warnings.push("Search was not valid, so it was ignored.");
  }

  return { search, warnings };
}

// ---------------------------------------------------------------------------
// F2-AC4: the lead page actions.
// ---------------------------------------------------------------------------

const leadIdSchema = z
  .string({ error: "Missing lead." })
  .min(1, "Missing lead.")
  .max(100, "Missing lead.");

export const addNoteSchema = z.object({
  leadId: leadIdSchema,
  body: z
    .string({ error: "Write a note first." })
    .trim()
    .min(1, "Write a note first.")
    .max(NOTE_MAX_LENGTH, "Notes can be at most 2,000 characters."),
});

export const logCallSchema = z.object({
  leadId: leadIdSchema,
  body: z
    .string()
    .trim()
    .max(NOTE_MAX_LENGTH, "Call notes can be at most 2,000 characters.")
    .optional()
    .transform((body) => (body === "" ? undefined : body)),
});

export const changeStatusSchema = z.object({
  leadId: leadIdSchema,
  status: z.enum(LEAD_STATUSES, { error: "Choose a status." }),
});

// ---------------------------------------------------------------------------
// F4-AC6: the broker's reassign form.
// ---------------------------------------------------------------------------

export const reassignLeadSchema = z.object({
  leadId: leadIdSchema,
  agentId: z
    .string({ error: "Choose an agent." })
    .min(1, "Choose an agent.")
    .max(100, "Choose an agent."),
});
