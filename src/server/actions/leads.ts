"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { REQUEST_INFO_RATE_LIMIT } from "@/lib/domain/rate-limit";
import {
  addNoteSchema,
  changeStatusSchema,
  logCallSchema,
  requestInfoSchema,
} from "@/lib/validation/leads";
import {
  addLeadNote,
  changeLeadStatus,
  createInquiry,
  type LeadWriteRefusal,
  type LeadWriteResult,
  logLeadCall,
} from "@/server/leads";
import { logSecurityEvent } from "@/server/auth";
import { checkFormRateLimit, clientIp } from "@/server/rate-limit";

/**
 * F2-AC4 lead page actions. Each one validates (Zod), then calls the DAL, which checks
 * the role and the lead's owner (F2-AC1) and writes one timeline entry with its author at
 * `now`; then it refreshes. Failures come back as `{ ok: false, error }`, never as thrown
 * errors (A10).
 */

export type LeadActionResult =
  { ok: true; data: { activityId: string } } | { ok: false; error: string };

const GENERIC_ERROR = "Something went wrong. Please try again.";

const REFUSAL_MESSAGES: Record<LeadWriteRefusal, string> = {
  UNAUTHENTICATED: "Sign in to continue.",
  FORBIDDEN: "You do not have access to leads.",
  NOT_FOUND: "Lead not found.",
  SAME_STATUS: "This lead already has that status.",
  CHANGED: "This lead just changed. Reload the page and try again.",
};

/** A form field as a string, or undefined when it is missing. */
function field(formData: FormData, name: string): unknown {
  const value = formData.get(name);
  return value === null ? undefined : value;
}

function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form and try again.";
}

/** Refreshes after a successful write and turns the DAL result into the form's result. */
function finish(result: LeadWriteResult): LeadActionResult {
  if (!result.ok) return { ok: false, error: REFUSAL_MESSAGES[result.reason] };
  refresh();
  return { ok: true, data: { activityId: result.activityId } };
}

/** Runs an action and turns any unexpected error into a generic result (fail closed). */
async function safely<R extends { ok: boolean }>(
  action: () => Promise<R>,
): Promise<R | { ok: false; error: string }> {
  try {
    return await action();
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        at: new Date().toISOString(),
        type: "leads.action_failed",
        reason: error instanceof Error ? error.name : "UNKNOWN",
      }),
    );
    return { ok: false, error: GENERIC_ERROR };
  }
}

export async function addNote(
  _previous: LeadActionResult | null,
  formData: FormData,
): Promise<LeadActionResult> {
  return safely(async () => {
    const parsed = addNoteSchema.safeParse({
      leadId: field(formData, "leadId"),
      body: field(formData, "body"),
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
      leadId: field(formData, "leadId"),
      body: field(formData, "body"),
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
      leadId: field(formData, "leadId"),
      status: field(formData, "status"),
    });
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    return finish(
      await changeLeadStatus(parsed.data.leadId, parsed.data.status),
    );
  });
}

// ---------------------------------------------------------------------------
// F1-AC8 to F1-AC10: the listing page's "Request info" form. Public, so there is no
// role check: after validation, the per-IP rate limit is the gate (#14 A06). Nothing
// cached depends on leads, so there is no cache to update.
// ---------------------------------------------------------------------------

export type RequestInfoField = "name" | "email" | "phone" | "message";

export type RequestInfoResult =
  | { ok: true; data: { merged: boolean } }
  | {
      ok: false;
      error: string;
      /** Inline errors per field (F1-AC8). */
      fieldErrors?: Partial<Record<RequestInfoField, string[]>>;
      /** What the visitor typed, so the form can show it again. */
      values?: Record<RequestInfoField, string>;
    };

const REQUEST_INFO_FIELDS: readonly RequestInfoField[] = [
  "name",
  "email",
  "phone",
  "message",
];
const LISTING_GONE = "This home is no longer available.";
const TOO_MANY_REQUESTS =
  "Too many requests. Please try again in a few minutes.";

/** A field as typed, for redisplay: files and missing fields become "". */
function typed(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function requestInfo(
  _previous: RequestInfoResult | null,
  formData: FormData,
): Promise<RequestInfoResult> {
  return safely(async (): Promise<RequestInfoResult> => {
    const parsed = requestInfoSchema.safeParse({
      listingId: field(formData, "listingId"),
      name: field(formData, "name"),
      email: field(formData, "email"),
      phone: field(formData, "phone"),
      message: field(formData, "message"),
    });
    if (!parsed.success) {
      const errors = z.flattenError(parsed.error).fieldErrors;
      // The listing id is a hidden field, so a bad one means the page is stale or forged.
      if (errors.listingId) return { ok: false, error: LISTING_GONE };
      return {
        ok: false,
        error: "Check the highlighted fields.",
        fieldErrors: Object.fromEntries(
          REQUEST_INFO_FIELDS.flatMap((name) =>
            errors[name] ? [[name, errors[name]]] : [],
          ),
        ),
        values: {
          name: typed(formData, "name"),
          email: typed(formData, "email"),
          phone: typed(formData, "phone"),
          message: typed(formData, "message"),
        },
      };
    }

    const ip = await clientIp();
    const allowed = await checkFormRateLimit(
      "request-info",
      ip,
      REQUEST_INFO_RATE_LIMIT,
    );
    if (!allowed) {
      // Who was refused, never what they sent (#14 A09).
      logSecurityEvent({
        type: "form.rate_limited",
        resource: "form:request-info",
        ip,
      });
      return { ok: false, error: TOO_MANY_REQUESTS };
    }

    const result = await createInquiry(parsed.data);
    if (!result.ok) return { ok: false, error: LISTING_GONE };
    return { ok: true, data: { merged: result.merged } };
  });
}
