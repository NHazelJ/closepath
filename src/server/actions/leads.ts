"use server";

import { refresh } from "next/cache";

import {
  addNoteSchema,
  changeStatusSchema,
  logCallSchema,
} from "@/lib/validation/leads";
import {
  firstError,
  formField,
  GENERIC_ERROR,
  logActionFailure,
} from "@/server/actions/form-helpers";
import {
  addLeadNote,
  changeLeadStatus,
  type LeadWriteRefusal,
  type LeadWriteResult,
  logLeadCall,
} from "@/server/leads";

/**
 * F2-AC4 lead page actions. Each one validates (Zod), then calls the DAL, which checks
 * the role and the lead's owner (F2-AC1) and writes one timeline entry with its author at
 * `now`; then it refreshes. Failures come back as `{ ok: false, error }`, never as thrown
 * errors (A10).
 */

export type LeadActionResult =
  { ok: true; data: { activityId: string } } | { ok: false; error: string };

const REFUSAL_MESSAGES: Record<LeadWriteRefusal, string> = {
  UNAUTHENTICATED: "Sign in to continue.",
  FORBIDDEN: "You do not have access to leads.",
  NOT_FOUND: "Lead not found.",
  SAME_STATUS: "This lead already has that status.",
  CHANGED: "This lead just changed. Reload the page and try again.",
};

/** Refreshes after a successful write and turns the DAL result into the form's result. */
function finish(result: LeadWriteResult): LeadActionResult {
  if (!result.ok) return { ok: false, error: REFUSAL_MESSAGES[result.reason] };
  refresh();
  return { ok: true, data: { activityId: result.activityId } };
}

/** Runs an action and turns any unexpected error into a generic result (fail closed). */
async function safely(
  action: () => Promise<LeadActionResult>,
): Promise<LeadActionResult> {
  try {
    return await action();
  } catch (error) {
    logActionFailure("leads.action_failed", error);
    return { ok: false, error: GENERIC_ERROR };
  }
}

export async function addNote(
  _previous: LeadActionResult | null,
  formData: FormData,
): Promise<LeadActionResult> {
  return safely(async () => {
    const parsed = addNoteSchema.safeParse({
      leadId: formField(formData, "leadId"),
      body: formField(formData, "body"),
    });
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    return finish(await addLeadNote(parsed.data.leadId, parsed.data.body));
  });
}

export async function logCall(
  _previous: LeadActionResult | null,
  formData: FormData,
): Promise<LeadActionResult> {
  return safely(async () => {
    const parsed = logCallSchema.safeParse({
      leadId: formField(formData, "leadId"),
      body: formField(formData, "body"),
    });
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    return finish(await logLeadCall(parsed.data.leadId, parsed.data.body));
  });
}

export async function changeStatus(
  _previous: LeadActionResult | null,
  formData: FormData,
): Promise<LeadActionResult> {
  return safely(async () => {
    const parsed = changeStatusSchema.safeParse({
      leadId: formField(formData, "leadId"),
      status: formField(formData, "status"),
    });
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    return finish(
      await changeLeadStatus(parsed.data.leadId, parsed.data.status),
    );
  });
}
