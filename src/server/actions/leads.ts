"use server";

import { refresh } from "next/cache";
import type { z } from "zod";

import type { LeadStatus } from "@/lib/domain/lead-scoring";
import {
  addNoteSchema,
  changeStatusSchema,
  logCallSchema,
} from "@/lib/validation/leads";
import { ForbiddenError, UnauthenticatedError } from "@/server/auth";
import { db } from "@/server/db";
import {
  currentLeadViewer,
  findAccessibleLead,
  type LeadViewerContext,
} from "@/server/leads";

/**
 * F2-AC4 lead page actions. Each one validates (Zod), authorizes (role, then the lead's
 * owner, F2-AC1), writes one timeline entry with its author at `now`, then refreshes.
 * Failures come back as `{ ok: false, error }`, never as thrown errors (A10).
 */

export type LeadActionResult =
  { ok: true; data: { activityId: string } } | { ok: false; error: string };

const GENERIC_ERROR = "Something went wrong. Please try again.";

/** A form field as a string, or undefined when it is missing. */
function field(formData: FormData, name: string): unknown {
  const value = formData.get(name);
  return value === null ? undefined : value;
}

function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form and try again.";
}

type Authorized =
  | {
      ok: true;
      context: LeadViewerContext;
      lead: { id: string; status: LeadStatus };
    }
  | { ok: false; error: string };

async function authorize(leadId: string): Promise<Authorized> {
  let context: LeadViewerContext;
  try {
    context = await currentLeadViewer();
  } catch (error) {
    if (error instanceof UnauthenticatedError) {
      return { ok: false, error: "Sign in to continue." };
    }
    if (error instanceof ForbiddenError) {
      return { ok: false, error: "You do not have access to leads." };
    }
    throw error;
  }
  const lead = await findAccessibleLead(context, leadId);
  if (lead === null) return { ok: false, error: "Lead not found." };
  return { ok: true, context, lead };
}

/** Runs an action and turns any unexpected error into a generic result (fail closed). */
async function safely(
  action: () => Promise<LeadActionResult>,
): Promise<LeadActionResult> {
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

    const access = await authorize(parsed.data.leadId);
    if (!access.ok) return access;

    const activity = await db.leadActivity.create({
      data: {
        leadId: access.lead.id,
        type: "NOTE",
        body: parsed.data.body,
        authorId: access.context.user.id,
        createdAt: new Date(),
      },
      select: { id: true },
    });

    refresh();
    return { ok: true, data: { activityId: activity.id } };
  });
}

/** Only a logged call counts as contact, so only this sets lastContactedAt (F2-AC7). */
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

    const access = await authorize(parsed.data.leadId);
    if (!access.ok) return access;

    const now = new Date();
    const [activity] = await db.$transaction([
      db.leadActivity.create({
        data: {
          leadId: access.lead.id,
          type: "CALL",
          body: parsed.data.body ?? null,
          authorId: access.context.user.id,
          createdAt: now,
        },
        select: { id: true },
      }),
      db.lead.update({
        where: { id: access.lead.id },
        data: { lastContactedAt: now },
        select: { id: true },
      }),
    ]);

    refresh();
    return { ok: true, data: { activityId: activity.id } };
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

    const access = await authorize(parsed.data.leadId);
    if (!access.ok) return access;

    const from = access.lead.status;
    const to = parsed.data.status;
    if (from === to) {
      return { ok: false, error: "This lead already has that status." };
    }

    const result = await db.$transaction(async (tx) => {
      // Only if the status is still what we read, so two changes at once can't both log.
      const { count } = await tx.lead.updateMany({
        where: { id: access.lead.id, status: from },
        data: { status: to },
      });
      if (count === 0) return null;
      return tx.leadActivity.create({
        data: {
          leadId: access.lead.id,
          type: "STATUS_CHANGE",
          body: `${from} → ${to}`,
          authorId: access.context.user.id,
          createdAt: new Date(),
        },
        select: { id: true },
      });
    });
    if (result === null) {
      return {
        ok: false,
        error: "This lead just changed. Reload the page and try again.",
      };
    }

    refresh();
    return { ok: true, data: { activityId: result.id } };
  });
}
