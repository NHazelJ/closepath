"use server";

import { refresh } from "next/cache";

import { reassignLeadSchema } from "@/lib/validation/leads";
import {
  firstError,
  formField,
  GENERIC_ERROR,
  logActionFailure,
} from "@/server/actions/form-helpers";
import { reassignLead, type ReassignRefusal } from "@/server/broker";

/**
 * F4-AC6 broker actions: reassign a lead to another agent. Validates (Zod), then calls the
 * DAL, which checks the broker role (F4-AC1); then it refreshes. Failures come back as
 * `{ ok: false, error }`, never as thrown errors (A10).
 */

export type ReassignActionResult =
  { ok: true; data: { activityId: string } } | { ok: false; error: string };

const REFUSAL_MESSAGES: Record<ReassignRefusal, string> = {
  UNAUTHENTICATED: "Sign in to continue.",
  FORBIDDEN: "Only the broker can reassign leads.",
  NOT_FOUND: "Lead not found.",
  AGENT_NOT_FOUND: "That agent was not found.",
  AGENT_INACTIVE: "That agent is inactive and can't receive leads.",
  SAME_AGENT: "This lead is already assigned to that agent.",
  CHANGED: "This lead just changed. Reload the page and try again.",
};

export async function reassign(
  _previous: ReassignActionResult | null,
  formData: FormData,
): Promise<ReassignActionResult> {
  try {
    const parsed = reassignLeadSchema.safeParse({
      leadId: formField(formData, "leadId"),
      agentId: formField(formData, "agentId"),
    });
    if (!parsed.success) {
      return { ok: false, error: firstError(parsed.error) };
    }
    const result = await reassignLead(parsed.data.leadId, parsed.data.agentId);
    if (!result.ok) {
      return { ok: false, error: REFUSAL_MESSAGES[result.reason] };
    }
    refresh();
    return { ok: true, data: { activityId: result.activityId } };
  } catch (error) {
    logActionFailure("broker.action_failed", error);
    return { ok: false, error: GENERIC_ERROR };
  }
}
